import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Prisma, StatusEvento, StatusPagamento } from '@prisma/client';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreatePagamentoDto, DadosCartaoDto, EditarParcelaDto, PedidoProrrogacaoDto } from './dto/pagamento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { registroHistorico } from 'src/common/historico';
import {
    abrirAditivo,
    aditivoPendente,
    DadosDoItemDeParcela,
    descartarAditivoSeVazio,
    DESCRICAO_DEVOLUCAO,
    descreverItemDeParcela,
    descricaoAditivo,
    ehDevolucao,
    lerItemDeParcela,
    marcaDaParcela,
    MSG_ADITIVO_ASSINADO_PARCELAS,
    STATUS_ACEITAM_ADITIVO,
    STATUS_PAGAMENTO_EM_ABERTO,
    UNIDADE_AJUSTE_DE_PARCELA,
} from 'src/common/aditivo';
import { ParcelaDescrita, descreverParcela, quitarPagamentosAutomaticos } from 'src/common/pagamento-automatico';

interface DadosCartao {
    numero: string;
    nome: string;
    validade: string;
}

interface CartaoCriptografado {
    iv: string;
    tag: string;
    conteudo: string;
}

function chaveCartao(): Buffer {
    const segredo = process.env.CARTAO_CHAVE;
    if (!segredo) {
        throw new InternalServerErrorException('CARTAO_CHAVE não configurada no .env do backend.');
    }
    return createHash('sha256').update(segredo).digest();
}

function criptografarCartao(dados: DadosCartao): CartaoCriptografado {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', chaveCartao(), iv);
    const conteudo = Buffer.concat([cipher.update(JSON.stringify(dados), 'utf8'), cipher.final()]);
    return {
        iv: iv.toString('base64'),
        tag: cipher.getAuthTag().toString('base64'),
        conteudo: conteudo.toString('base64'),
    };
}

function descriptografarCartao(cartao: CartaoCriptografado): DadosCartao {
    const decipher = createDecipheriv('aes-256-gcm', chaveCartao(), Buffer.from(cartao.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(cartao.tag, 'base64'));
    const texto = Buffer.concat([
        decipher.update(Buffer.from(cartao.conteudo, 'base64')),
        decipher.final(),
    ]).toString('utf8');
    return JSON.parse(texto);
}

export function cartaoMascarado(dadosDoCartao: unknown) {
    if (!dadosDoCartao) return null;
    try {
        const { numero, nome, validade } = descriptografarCartao(dadosDoCartao as CartaoCriptografado);
        return { final: numero.slice(-4), nome, validade };
    } catch {
        return null;
    }
}

export function ocultarCartao<T extends { dadosDoCartao?: unknown }>(pagamento: T) {
    const { dadosDoCartao, ...resto } = pagamento;
    return { ...resto, cartao: cartaoMascarado(dadosDoCartao) };
}

function criptografarCartaoValido(dados: DadosCartaoDto): Prisma.InputJsonValue {
    const [mes, ano] = dados.validade.split('/');
    if (dayjs(`20${ano}-${mes}-01`).endOf('month').isBefore(dayjs())) {
        throw new BadRequestException('Cartão vencido.');
    }
    return criptografarCartao({
        numero: dados.numero,
        nome: dados.nome.trim().toUpperCase(),
        validade: dados.validade,
    }) as unknown as Prisma.InputJsonValue;
}

const STATUS_EVENTO_COM_CARTAO: StatusEvento[] = ['CONTRATADO', 'EM_PLANEJAMENTO', 'EM_EXECUCAO', 'AGUARDANDO_ADITIVO'];

const SEM_DEVOLUCAO: Prisma.PagamentoWhereInput = {
    OR: [{ descricao: null }, { descricao: { not: DESCRICAO_DEVOLUCAO } }],
};

const NOMES_STATUS_PAGAMENTO: Record<StatusPagamento, string> = {
    PENDENTE: 'Pendente',
    PAGO: 'Pago',
    ATRASADO: 'Atrasado',
    CANCELADO: 'Cancelado',
    PAGAMENTO_AUTOMATICO: 'Pagamento automático',
    AGUARDANDO_CONFIRMACAO: 'Aguardando confirmação',
};

const EVENTO_EM_ADITIVO: StatusEvento[] = [...STATUS_ACEITAM_ADITIVO, StatusEvento.AGUARDANDO_ADITIVO];

const comoDiaMesAno = (texto: string | null | undefined) =>
    !texto ? null : texto.includes('-') ? texto.split('-').reverse().join('/') : texto;

function dataExiste(diaMesAno: string) {
    const [dia, mes, ano] = diaMesAno.split('/').map(Number);
    if (![dia, mes, ano].every(Number.isInteger) || ano < 1900) return false;
    const data = new Date(ano, mes - 1, dia);
    return data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia;
}

const METODOS_COM_COMPROVANTE = ['Pix', 'Boleto'];
const TIPO_DOCUMENTO_COMPROVANTE = 'Comprovante de pagamento';
const TIPO_DOCUMENTO_COMPROVANTE_RECUSADO = 'Comprovante recusado';
const MSG_AGUARDANDO_CONFIRMACAO = 'Aguarde a organização confirmar ou recusar o comprovante enviado.';

const CAMPOS_SO_DA_ORGANIZACAO = [
    'numeroParcela',
    'totalParcelas',
    'descricao',
    'valor',
    'vencimento',
    'dataPagamento',
    'status',
    'comprovanteUrl',
    'registradoPorId',
    'prorrogacaoSolicitada',
    'motivoProrrogacao',
] as const;

const comoTexto = (valor: unknown) => (valor === null || valor === undefined ? '' : String(valor));

@Injectable()
export class PagamentoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    private exigirAdministradorNaDevolucao(pagamento: { descricao: string | null }) {
        if (ehDevolucao(pagamento) && this.casl.usuario.papel !== 'ADMINISTRADOR') {
            throw new UnauthorizedException('Só a organização pode registrar a devolução ao cliente.');
        }
    }

    private historicoStatusPagamento(
        parcela: ParcelaDescrita,
        statusEvento: StatusEvento,
        anterior: StatusPagamento | null,
        novo: StatusPagamento,
    ) {
        const observacao = anterior
            ? `Status do pagamento ${descreverParcela(parcela)}: ${NOMES_STATUS_PAGAMENTO[anterior]} → ${NOMES_STATUS_PAGAMENTO[novo]}`
            : `Pagamento solicitado ${descreverParcela(parcela)}: ${NOMES_STATUS_PAGAMENTO[novo]}`;
        return registroHistorico(this.prisma, {
            eventoId: parcela.eventoId,
            statusEvento,
            usuario: this.casl.usuario,
            partes: [observacao],
        });
    }

    private async comCartaoDoEvento(data: CreatePagamentoDto) {
        if (data.status && data.status !== 'PENDENTE') return data;
        const comCartao = await this.prisma.pagamento.findFirst({
            where: { eventoId: data.eventoId, status: 'PAGAMENTO_AUTOMATICO', ...SEM_DEVOLUCAO },
            select: { dadosDoCartao: true },
        });
        if (!comCartao?.dadosDoCartao) return data;
        return {
            ...data,
            status: StatusPagamento.PAGAMENTO_AUTOMATICO,
            metodo: 'Cartão',
            dadosDoCartao: comCartao.dadosDoCartao as Prisma.InputJsonValue,
        };
    }

    async create(data: CreatePagamentoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const { dadosDoCartao: _ignorado, ...dto } = data as CreatePagamentoDto & { dadosDoCartao?: unknown };
        const evento = await this.prisma.evento.findUnique({ where: { id: dto.eventoId }, select: { status: true } });
        if (!evento) throw new NotFoundException('Evento não encontrado.');
        const [pagamento] = await this.prisma.$transaction([
            this.prisma.pagamento.create({
                data: { ...dto, metodo: null, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') },
            }),
            this.historicoStatusPagamento(dto, evento.status, null, dto.status ?? 'PENDENTE'),
        ]);
        return ocultarCartao(pagamento);
    }

    async createMany(data: CreatePagamentoDto[]) {
        const perm = this.casl.ability;
        if(!perm.can("create","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const itens = await Promise.all(
            data.map((item) => {
                const { dadosDoCartao: _ignorado, ...dto } = item as CreatePagamentoDto & { dadosDoCartao?: unknown };
                return this.comCartaoDoEvento(dto);
            }),
        );
        return this.prisma.pagamento.createMany({ data: itens.map((item) => ({ ...item, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') })) });
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        await quitarPagamentosAutomaticos(this.prisma);
        return (await this.prisma.pagamento.findMany()).map(ocultarCartao);
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        await quitarPagamentosAutomaticos(this.prisma, { id });
        const pagamento = await this.prisma.pagamento.findUnique({ where: { id } });
        return pagamento && ocultarCartao(pagamento);
    }

    async findByEvento(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        await quitarPagamentosAutomaticos(this.prisma, { eventoId });
        const pagamentos = await this.prisma.pagamento.findMany({
            where: { eventoId },
            include: { registradoPor: { select: { id: true, nome: true } } },
            orderBy: { id: 'asc' },
        });
        return pagamentos.map(ocultarCartao);
    }

    async findByStatus(eventoId: number, status: string) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        await quitarPagamentosAutomaticos(this.prisma, { eventoId });
        return (await this.prisma.pagamento.findMany({ where: { eventoId, status: status as any } })).map(ocultarCartao);
    }

    async update(id: number, data: CreatePagamentoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const { dadosDoCartao: _ignorado, ...dto } = data as CreatePagamentoDto & { dadosDoCartao?: unknown };
        data = dto;
        const atual = await this.prisma.pagamento.findUnique({
            where: { id },
            include: { evento: { select: { nome: true, status: true, clienteId: true } } },
        });
        if (!atual) throw new NotFoundException('Pagamento não encontrado.');
        this.exigirAdministradorNaDevolucao(atual);
        const usuario = this.casl.usuario;
        if (usuario.papel === 'CLIENTE') {
            if (atual.evento.clienteId !== usuario.id) throw new UnauthorizedException('Processo não autorizado');
            const mexeNoQueNaoPode = CAMPOS_SO_DA_ORGANIZACAO.some(
                (campo) => data[campo] !== undefined && comoTexto(data[campo]) !== comoTexto(atual[campo]),
            );
            if (mexeNoQueNaoPode) {
                throw new UnauthorizedException(
                    'Só a organização altera valor, vencimento, status e comprovante do pagamento. Use as opções da própria parcela.',
                );
            }
            if (data.metodo !== undefined && data.metodo !== atual.metodo) {
                if (atual.status === 'AGUARDANDO_CONFIRMACAO') throw new BadRequestException(MSG_AGUARDANDO_CONFIRMACAO);
                if (atual.status === 'PAGO') throw new BadRequestException('Esta parcela já foi paga.');
            }
            data = { metodo: data.metodo } as CreatePagamentoDto;
        } else if (EVENTO_EM_ADITIVO.includes(atual.evento.status) && !ehDevolucao(atual)) {
            if (data.valor !== undefined && Number(data.valor) !== atual.valor) {
                throw new BadRequestException(
                    'Depois da contratação, o valor da parcela muda por aditivo. Use a edição da parcela.',
                );
            }
        }
        const comprovanteNovo =
            data.comprovanteUrl && data.comprovanteUrl !== atual.comprovanteUrl ? data.comprovanteUrl : null;
        const novoStatus = data.status && data.status !== atual.status ? data.status : null;
        const numeroParcela = data.numeroParcela ?? atual.numeroParcela;
        const totalParcelas = data.totalParcelas ?? atual.totalParcelas;
        const [pagamento] = await this.prisma.$transaction([
            this.prisma.pagamento.update({ where: { id }, data }),
            ...(comprovanteNovo
                ? [
                      this.prisma.documento.create({
                          data: {
                              eventoId: atual.eventoId,
                              enviadoPorId: data.registradoPorId ?? atual.registradoPorId ?? this.casl.usuario.id,
                              nomeArquivo: `pagamento da parcela ${numeroParcela}/${totalParcelas} do evento ${atual.evento.nome}`,
                              tipo: 'Comprovante de pagamento',
                              url: comprovanteNovo,
                              visibilidade: ['CLIENTE', 'EQUIPE'],
                              criadoEm: atual.criadoEm,
                          },
                      }),
                  ]
                : []),
            ...(novoStatus
                ? [this.historicoStatusPagamento({ ...atual, ...data }, atual.evento.status, atual.status, novoStatus)]
                : []),
        ]);
        return ocultarCartao(pagamento);
    }

    private async validarEventoDoCartao(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("update","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const evento = await this.prisma.evento.findUnique({ where: { id: eventoId }, omit: { cartaoSalvo: false } });
        if (!evento) throw new NotFoundException('Evento não encontrado.');
        if (this.casl.usuario.papel === 'CLIENTE' && evento.clienteId !== this.casl.usuario.id) {
            throw new UnauthorizedException("Processo não autorizado")
        }
        return evento;
    }

    async salvarCartao(eventoId: number, dados: DadosCartaoDto) {
        await this.validarEventoDoCartao(eventoId);
        const cartao = criptografarCartaoValido(dados);
        await this.prisma.$transaction([
            this.prisma.evento.update({ where: { id: eventoId }, data: { cartaoSalvo: cartao } }),
            this.prisma.pagamento.updateMany({
                where: {
                    eventoId,
                    metodo: 'Cartão',
                    status: { not: 'PAGO' },
                    dadosDoCartao: { not: Prisma.DbNull },
                    ...SEM_DEVOLUCAO,
                },
                data: { dadosDoCartao: cartao },
            }),
        ]);
        return this.findByEvento(eventoId);
    }

    async removerCartao(eventoId: number) {
        const evento = await this.validarEventoDoCartao(eventoId);
        const agendados = await this.prisma.pagamento.findMany({
            where: { eventoId, status: 'PAGAMENTO_AUTOMATICO', ...SEM_DEVOLUCAO },
        });
        await this.prisma.$transaction([
            this.prisma.pagamento.updateMany({
                where: { id: { in: agendados.map((p) => p.id) } },
                data: { status: 'PENDENTE', metodo: null, dadosDoCartao: Prisma.DbNull },
            }),
            this.prisma.evento.update({ where: { id: eventoId }, data: { cartaoSalvo: Prisma.DbNull } }),
            ...agendados.map((p) => this.historicoStatusPagamento(p, evento.status, p.status, 'PENDENTE')),
        ]);
        return this.findByEvento(eventoId);
    }

    private exigirAdministrador() {
        if (this.casl.usuario.papel !== 'ADMINISTRADOR') throw new UnauthorizedException('Processo não autorizado');
    }

    private async cartaoDoAdministrador() {
        const usuario = await this.prisma.usuario.findUnique({
            where: { id: this.casl.usuario.id },
            select: { cartaoSalvo: true },
        });
        return (usuario?.cartaoSalvo ?? null) as Prisma.InputJsonValue | null;
    }

    private devolucoesAgendadasNoCartao(cartao: Prisma.InputJsonValue) {
        return this.prisma.pagamento.findMany({
            where: { descricao: DESCRICAO_DEVOLUCAO, status: 'PAGAMENTO_AUTOMATICO', dadosDoCartao: { equals: cartao } },
            include: { evento: { select: { status: true } } },
        });
    }

    async meuCartao() {
        this.exigirAdministrador();
        return { cartao: cartaoMascarado(await this.cartaoDoAdministrador()) };
    }

    async salvarMeuCartao(dados: DadosCartaoDto) {
        this.exigirAdministrador();
        const cartao = criptografarCartaoValido(dados);
        const anterior = await this.cartaoDoAdministrador();
        const agendadas = anterior ? await this.devolucoesAgendadasNoCartao(anterior) : [];
        await this.prisma.$transaction([
            this.prisma.usuario.update({ where: { id: this.casl.usuario.id }, data: { cartaoSalvo: cartao } }),
            this.prisma.pagamento.updateMany({
                where: { id: { in: agendadas.map((p) => p.id) } },
                data: { dadosDoCartao: cartao },
            }),
        ]);
        return { cartao: cartaoMascarado(cartao) };
    }

    async removerMeuCartao() {
        this.exigirAdministrador();
        const cartao = await this.cartaoDoAdministrador();
        const agendadas = cartao ? await this.devolucoesAgendadasNoCartao(cartao) : [];
        await this.prisma.$transaction([
            this.prisma.pagamento.updateMany({
                where: { id: { in: agendadas.map((p) => p.id) } },
                data: { status: 'PENDENTE', metodo: null, dadosDoCartao: Prisma.DbNull },
            }),
            this.prisma.usuario.update({ where: { id: this.casl.usuario.id }, data: { cartaoSalvo: Prisma.DbNull } }),
            ...agendadas.map((p) => this.historicoStatusPagamento(p, p.evento.status, p.status, 'PENDENTE')),
        ]);
        return { cartao: null };
    }

    async cartaoNaParcela(id: number, dados?: DadosCartaoDto, pagarAgora = false) {
        const pagamento = await this.prisma.pagamento.findUnique({ where: { id } });
        if (!pagamento) throw new NotFoundException('Pagamento não encontrado.');
        if (pagamento.status === 'PAGO') throw new BadRequestException('Esta parcela já foi paga.');
        if (pagamento.status === 'AGUARDANDO_CONFIRMACAO') throw new BadRequestException(MSG_AGUARDANDO_CONFIRMACAO);
        const devolucao = ehDevolucao(pagamento);
        this.exigirAdministradorNaDevolucao(pagamento);
        const evento = await this.validarEventoDoCartao(pagamento.eventoId);
        const cartaoSalvo = devolucao ? await this.cartaoDoAdministrador() : evento.cartaoSalvo;
        const cartao = dados
            ? criptografarCartaoValido(dados)
            : ((cartaoSalvo ?? pagamento.dadosDoCartao) as Prisma.InputJsonValue | null);
        if (!cartao || !cartaoMascarado(cartao)) {
            throw new BadRequestException(
                devolucao
                    ? 'Nenhum cartão salvo na sua conta. Informe os dados do cartão.'
                    : 'Nenhum cartão salvo para este evento. Informe os dados do cartão.',
            );
        }
        const novoStatus: StatusPagamento = pagarAgora
            ? 'PAGO'
            : pagamento.status === 'ATRASADO'
              ? 'ATRASADO'
              : 'PAGAMENTO_AUTOMATICO';
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.pagamento.update({
                where: { id },
                data: pagarAgora
                    ? {
                          metodo: 'Cartão',
                          status: 'PAGO',
                          dataPagamento: dayjs().format('DD/MM/YYYY'),
                          prorrogacaoSolicitada: false,
                          dadosDoCartao: cartao,
                      }
                    : {
                          metodo: 'Cartão',
                          status: novoStatus,
                          dadosDoCartao: cartao,
                      },
            }),
            ...(dados
                ? [
                      devolucao
                          ? this.prisma.usuario.update({ where: { id: this.casl.usuario.id }, data: { cartaoSalvo: cartao } })
                          : this.prisma.evento.update({ where: { id: evento.id }, data: { cartaoSalvo: cartao } }),
                  ]
                : []),
            ...(novoStatus !== pagamento.status
                ? [this.historicoStatusPagamento(pagamento, evento.status, pagamento.status, novoStatus)]
                : []),
        ]);
        return ocultarCartao(atualizado);
    }

    async mudarMetodoParcela(id: number, metodo?: string) {
        const pagamento = await this.prisma.pagamento.findUnique({ where: { id } });
        if (!pagamento) throw new NotFoundException('Pagamento não encontrado.');
        this.exigirAdministradorNaDevolucao(pagamento);
        if (pagamento.status === 'AGUARDANDO_CONFIRMACAO') throw new BadRequestException(MSG_AGUARDANDO_CONFIRMACAO);
        if (pagamento.status === 'PAGO') throw new BadRequestException('Esta parcela já foi paga.');
        const evento = await this.validarEventoDoCartao(pagamento.eventoId);
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.pagamento.update({
                where: { id },
                data: { status: 'PENDENTE', metodo: metodo ?? null, dadosDoCartao: Prisma.DbNull },
            }),
            ...(pagamento.status !== 'PENDENTE'
                ? [this.historicoStatusPagamento(pagamento, evento.status, pagamento.status, 'PENDENTE')]
                : []),
        ]);
        return ocultarCartao(atualizado);
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return ocultarCartao(await this.prisma.pagamento.delete({ where: { id } }));
    }

    private limparTexto(texto: string | undefined) {
        return (texto ?? '').replace(/[\[\]“”]/g, '').replace(/\s+/g, ' ').trim();
    }

    private numeroDaParcela(pagamento: { numeroParcela: number | null; totalParcelas: number | null }) {
        return `${pagamento.numeroParcela ?? '—'}${pagamento.totalParcelas ? `/${pagamento.totalParcelas}` : ''}`;
    }

    private async totalDoEvento(tx: Prisma.TransactionClient, eventoId: number, aditivoPendenteId?: number) {
        const { _sum } = await tx.itemEvento.aggregate({
            where: {
                eventoId,
                ...(aditivoPendenteId
                    ? { OR: [{ aditivoId: null }, { aditivoId: { not: aditivoPendenteId } }, { unidade: UNIDADE_AJUSTE_DE_PARCELA }] }
                    : {}),
            },
            _sum: { total: true },
        });
        return Number((_sum.total ?? 0).toFixed(2));
    }

    async editarParcela(id: number, dto: EditarParcelaDto) {
        const pagamento = await this.carregarParcela(id);
        this.exigirAdministrador();
        const devolucao = ehDevolucao(pagamento);
        const vencimentoAtual = comoDiaMesAno(pagamento.vencimento);
        const vencimentoNovo = dto.vencimento !== undefined ? comoDiaMesAno(dto.vencimento) : undefined;
        if (vencimentoNovo !== undefined && (!vencimentoNovo || !dataExiste(vencimentoNovo))) {
            throw new BadRequestException('Informe uma data de vencimento válida.');
        }
        const valorNovo = dto.valor !== undefined ? Number(Number(dto.valor).toFixed(2)) : undefined;
        const descricaoNova = dto.descricao !== undefined ? dto.descricao.trim() || null : undefined;
        if (devolucao && descricaoNova !== undefined && descricaoNova !== pagamento.descricao) {
            throw new BadRequestException('A descrição da devolução ao cliente não pode ser alterada.');
        }
        const status = pagamento.evento.status;
        const mudaValor = valorNovo !== undefined && valorNovo !== pagamento.valor;
        const mudaVencimento = vencimentoNovo !== undefined && vencimentoNovo !== vencimentoAtual;
        const mudaDescricao = descricaoNova !== undefined && descricaoNova !== pagamento.descricao;
        const antesDaContratacao = status === StatusEvento.RASCUNHO || status === StatusEvento.AGUARDANDO_APROVACAO;
        const emAditivo = EVENTO_EM_ADITIVO.includes(status) && !devolucao;
        const ajustaTotal = mudaValor && !devolucao && !antesDaContratacao;
        const pedidoPendente = pagamento.prorrogacaoSolicitada;
        const concedePedido = pedidoPendente && mudaVencimento;
        const recusaPedido = pedidoPendente && !mudaVencimento;
        const motivo = this.limparTexto(dto.justificativa);
        const motivoValido = motivo.length >= 3 && motivo.length <= 500;
        const usaItem = emAditivo ? ajustaTotal || concedePedido : ajustaTotal;

        if (mudaValor && pagamento.status === 'AGUARDANDO_CONFIRMACAO') {
            throw new BadRequestException(`${MSG_AGUARDANDO_CONFIRMACAO} Depois disso, altere o valor da parcela.`);
        }
        if (ajustaTotal && !STATUS_PAGAMENTO_EM_ABERTO.includes(pagamento.status)) {
            throw new BadRequestException('Só é possível alterar o valor de parcelas em aberto.');
        }
        if ((ajustaTotal || (concedePedido && emAditivo)) && !motivoValido) {
            throw new BadRequestException('Informe o motivo da alteração (de 3 a 500 letras): ele vai escrito no aditivo.');
        }
        if (recusaPedido && !motivoValido) {
            throw new BadRequestException('Informe o motivo da recusa da prorrogação (de 3 a 500 letras): o cliente vê.');
        }

        const marca = marcaDaParcela(pagamento.id);
        const precisaDoAditivo = emAditivo && (ajustaTotal || concedePedido);
        const pendente = precisaDoAditivo ? await aditivoPendente(this.prisma, pagamento.eventoId) : null;
        if (precisaDoAditivo && pendente?.assinadoUrl) throw new BadRequestException(MSG_ADITIVO_ASSINADO_PARCELAS);
        const itemDaParcela = usaItem
            ? await this.prisma.itemEvento.findFirst({
                  where: {
                      eventoId: pagamento.eventoId,
                      unidade: UNIDADE_AJUSTE_DE_PARCELA,
                      descricao: { endsWith: marca },
                      aditivoId: emAditivo ? (pendente?.id ?? -1) : null,
                  },
              })
            : null;

        const dadosDaParcela = {
            ...(mudaValor ? { valor: valorNovo } : {}),
            ...(mudaVencimento ? { vencimento: vencimentoNovo } : {}),
            ...(mudaDescricao ? { descricao: descricaoNova } : {}),
            ...(pedidoPendente
                ? { prorrogacaoSolicitada: false, motivoProrrogacao: recusaPedido && motivo ? `Recusada: ${motivo}` : null }
                : {}),
        };
        if (Object.keys(dadosDaParcela).length === 0) {
            return { ...ocultarCartao(pagamento), viaAditivo: false, aditivoNumero: null, valorTotalEvento: null };
        }

        const arredondar = (n: number) => Number(n.toFixed(2));
        const numero = this.numeroDaParcela(pagamento);
        const variacao = (n: number) => `${n > 0 ? '+' : '−'} R$ ${Math.abs(n).toFixed(2)}`;
        const linha = (...partes: string[]) => partes.map((p) => p.replace(/;/g, ',')).join('; ');
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');

        const resultado = await this.prisma.$transaction(async (tx) => {
            const totalAntes = ajustaTotal ? await this.totalDoEvento(tx, pagamento.eventoId, pendente?.id) : 0;
            await tx.pagamento.update({ where: { id }, data: dadosDaParcela });

            let aditivoAtual = pendente;
            let tirouItem = false;
            let totalDepois: number | null = null;
            const registros: string[] = [];

            if (mudaValor && !ajustaTotal) {
                registros.push(`valor "R$ ${pagamento.valor.toFixed(2)}" → "R$ ${valorNovo!.toFixed(2)}"`);
            }
            if (mudaVencimento) registros.push(`vencimento "${vencimentoAtual ?? '—'}" → "${vencimentoNovo}"`);
            if (mudaDescricao) registros.push(`descrição "${pagamento.descricao ?? '—'}" → "${descricaoNova ?? '—'}"`);

            if (usaItem) {
                const antes = itemDaParcela ? lerItemDeParcela(itemDaParcela) : {};
                const diferencaAgora = ajustaTotal ? arredondar(valorNovo! - pagamento.valor) : 0;
                const acumulado = arredondar((itemDaParcela?.total ?? 0) + diferencaAgora);
                const valorOriginal = arredondar(pagamento.valor - (itemDaParcela?.total ?? 0));
                const valorFinal = ajustaTotal ? valorNovo! : pagamento.valor;
                const doCliente = concedePedido
                    ? this.limparTexto(/Motivo:\s*([\s\S]*)$/.exec(pagamento.motivoProrrogacao ?? '')?.[1] ?? pagamento.motivoProrrogacao ?? '')
                    : '';
                const dados: DadosDoItemDeParcela = {
                    ...(acumulado !== 0 ? { valorDe: valorOriginal, valorPara: valorFinal } : {}),
                    ...(concedePedido
                        ? { vencimentoDe: antes.vencimentoDe ?? vencimentoAtual ?? '—', vencimentoPara: vencimentoNovo! }
                        : antes.vencimentoDe
                          ? { vencimentoDe: antes.vencimentoDe, vencimentoPara: antes.vencimentoPara }
                          : {}),
                    ...(concedePedido && doCliente
                        ? { justificativaCliente: doCliente }
                        : antes.justificativaCliente
                          ? { justificativaCliente: antes.justificativaCliente }
                          : {}),
                    ...(ajustaTotal || concedePedido
                        ? { justificativaOrganizacao: motivo }
                        : antes.justificativaOrganizacao
                          ? { justificativaOrganizacao: antes.justificativaOrganizacao }
                          : {}),
                };
                const temConteudo = acumulado !== 0 || dados.vencimentoPara !== undefined;
                if (!temConteudo && itemDaParcela) {
                    await tx.itemEvento.delete({ where: { id: itemDaParcela.id } });
                    tirouItem = true;
                } else if (temConteudo) {
                    if (emAditivo) {
                        aditivoAtual = await abrirAditivo(
                            tx,
                            pendente,
                            { id: pagamento.eventoId, status },
                            this.casl.usuario.id,
                            agora,
                        );
                    }
                    const descricao = descreverItemDeParcela(dados, marca);
                    if (itemDaParcela) {
                        await tx.itemEvento.update({
                            where: { id: itemDaParcela.id },
                            data: { descricao, precoUnitario: acumulado, total: acumulado },
                        });
                    } else {
                        await tx.itemEvento.create({
                            data: {
                                eventoId: pagamento.eventoId,
                                aditivoId: aditivoAtual?.id ?? null,
                                nome: `Alteração da parcela ${numero}`,
                                descricao,
                                quantidade: 1,
                                unidade: UNIDADE_AJUSTE_DE_PARCELA,
                                precoUnitario: acumulado,
                                total: acumulado,
                                criadoEm: agora,
                            },
                        });
                    }
                }
                if (ajustaTotal) {
                    totalDepois = await this.totalDoEvento(tx, pagamento.eventoId, aditivoAtual?.id);
                    await tx.evento.update({ where: { id: pagamento.eventoId }, data: { valorProposto: totalDepois, atualizadoEm: agora } });
                    registros.push(
                        `valor da parcela ${numero} de R$ ${pagamento.valor.toFixed(2)} para R$ ${valorNovo!.toFixed(2)} (${variacao(diferencaAgora)})`,
                        `valor total do evento R$ ${totalAntes.toFixed(2)} → R$ ${totalDepois.toFixed(2)}`,
                    );
                }
                registros.push(
                    tirouItem
                        ? 'alteração desfeita e retirada do aditivo'
                        : aditivoAtual
                          ? `alteração registrada no ${descricaoAditivo(aditivoAtual.numero)}`
                          : 'alteração registrada no evento',
                    `justificativa: ${motivo}`,
                );
            } else if (motivo && !recusaPedido) {
                registros.push(`motivo: ${motivo}`);
            }

            if (concedePedido) {
                registros.push(`prorrogação aprovada até ${vencimentoNovo}`);
            } else if (recusaPedido) {
                registros.push('prorrogação recusada', ...(motivo ? [`motivo: ${motivo}`] : []));
            }

            if (tirouItem && pendente) {
                await descartarAditivoSeVazio(tx, pendente, this.casl.usuario.id, agora);
            }

            if (registros.length > 0) {
                const eventoAgora = await tx.evento.findUniqueOrThrow({ where: { id: pagamento.eventoId }, select: { status: true } });
                await tx.historicoEvento.create({
                    data: {
                        eventoId: pagamento.eventoId,
                        usuarioId: this.casl.usuario.id,
                        statusNovo: eventoAgora.status,
                        observacao: linha(`Pagamento ${descreverParcela(pagamento)} alterado`, ...registros),
                        criadoEm: agora,
                    },
                });
            }
            const aditivoDaAlteracao = tirouItem ? null : aditivoAtual;
            return { aditivoNumero: aditivoDaAlteracao?.numero ?? null, valorTotalEvento: totalDepois };
        });

        const atualizado = await this.prisma.pagamento.findUniqueOrThrow({ where: { id } });
        return { ...ocultarCartao(atualizado), viaAditivo: resultado.aditivoNumero !== null, ...resultado };
    }

    async solicitarProrrogacao(id: number, dto: PedidoProrrogacaoDto) {
        const pagamento = await this.carregarParcela(id);
        this.exigirDonoOuAdministrador(pagamento);
        const usuario = this.casl.usuario;
        if (usuario.papel !== 'CLIENTE') {
            throw new UnauthorizedException('Só o cliente do evento pode solicitar a prorrogação.');
        }
        if (ehDevolucao(pagamento)) throw new BadRequestException('A devolução ao cliente não tem prorrogação.');
        if (!EVENTO_EM_ADITIVO.includes(pagamento.evento.status)) {
            throw new BadRequestException('A prorrogação só pode ser solicitada depois da contratação do evento.');
        }
        if (!STATUS_PAGAMENTO_EM_ABERTO.includes(pagamento.status)) {
            throw new BadRequestException('Só é possível pedir prorrogação de parcelas em aberto.');
        }
        if (pagamento.prorrogacaoSolicitada) {
            throw new BadRequestException('Já existe um pedido de prorrogação para esta parcela.');
        }
        const motivo = this.limparTexto(dto.motivo);
        if (motivo.length < 3 || motivo.length > 500) {
            throw new BadRequestException('Descreva o motivo da solicitação (de 3 a 500 letras).');
        }
        const novoVencimento = comoDiaMesAno(dto.novoVencimento);
        if (!novoVencimento || !dataExiste(novoVencimento)) {
            throw new BadRequestException('Informe uma data de vencimento válida.');
        }
        const vencimentoAtual = comoDiaMesAno(pagamento.vencimento);
        const tempo = (diaMesAno: string) => {
            const [dia, mes, ano] = diaMesAno.split('/').map(Number);
            return new Date(ano, mes - 1, dia).getTime();
        };
        const limite = vencimentoAtual && dataExiste(vencimentoAtual) ? tempo(vencimentoAtual) : dayjs().startOf('day').valueOf();
        if (tempo(novoVencimento) <= limite) {
            throw new BadRequestException('A nova data precisa ser depois do vencimento atual.');
        }

        await this.prisma.$transaction([
            this.prisma.pagamento.update({
                where: { id },
                data: { prorrogacaoSolicitada: true, motivoProrrogacao: `Nova data pedida: ${novoVencimento}. Motivo: ${motivo}` },
            }),
            registroHistorico(this.prisma, {
                eventoId: pagamento.eventoId,
                statusEvento: pagamento.evento.status,
                usuario,
                partes: [
                    `Prorrogação solicitada para a parcela ${descreverParcela(pagamento)}`,
                    `vencimento ${vencimentoAtual ?? '—'} → ${novoVencimento}`,
                    `motivo: ${motivo}`,
                ],
            }),
        ]);
        return ocultarCartao(await this.prisma.pagamento.findUniqueOrThrow({ where: { id } }));
    }

    async cancelarProrrogacao(id: number) {
        const pagamento = await this.carregarParcela(id);
        this.exigirDonoOuAdministrador(pagamento);
        if (this.casl.usuario.papel !== 'CLIENTE') {
            throw new UnauthorizedException('Só o cliente do evento pode cancelar o pedido de prorrogação.');
        }
        if (!pagamento.prorrogacaoSolicitada) {
            throw new BadRequestException('Esta parcela não tem pedido de prorrogação aguardando decisão.');
        }
        await this.prisma.$transaction([
            this.prisma.pagamento.update({ where: { id }, data: { prorrogacaoSolicitada: false, motivoProrrogacao: null } }),
            registroHistorico(this.prisma, {
                eventoId: pagamento.eventoId,
                statusEvento: pagamento.evento.status,
                usuario: this.casl.usuario,
                partes: [`Pedido de prorrogação da parcela ${descreverParcela(pagamento)} cancelado pelo cliente`],
            }),
        ]);
        return ocultarCartao(await this.prisma.pagamento.findUniqueOrThrow({ where: { id } }));
    }

    private async carregarParcela(id: number) {
        const pagamento = await this.prisma.pagamento.findUnique({
            where: { id },
            include: { evento: { select: { id: true, nome: true, status: true, clienteId: true } } },
        });
        if (!pagamento) throw new NotFoundException('Pagamento não encontrado.');
        return pagamento;
    }

    private exigirDonoOuAdministrador(pagamento: { evento: { clienteId: number } }) {
        if (!this.casl.ability.can('update', 'Pagamento')) throw new UnauthorizedException('Processo não autorizado');
        const usuario = this.casl.usuario;
        if (usuario.papel === 'CLIENTE' && usuario.id !== pagamento.evento.clienteId) {
            throw new UnauthorizedException('Processo não autorizado');
        }
    }

    async enviarComprovante(id: number, comprovanteUrl: string) {
        const pagamento = await this.carregarParcela(id);
        this.exigirDonoOuAdministrador(pagamento);
        this.exigirAdministradorNaDevolucao(pagamento);
        if (pagamento.status === 'PAGO') throw new BadRequestException('Esta parcela já foi paga.');
        if (!METODOS_COM_COMPROVANTE.includes(pagamento.metodo ?? '')) {
            throw new BadRequestException('O comprovante vale para parcelas em Pix ou boleto. Escolha uma dessas formas de pagamento antes.');
        }
        const aceitam: StatusPagamento[] = ['PENDENTE', 'ATRASADO', 'AGUARDANDO_CONFIRMACAO'];
        if (!aceitam.includes(pagamento.status)) throw new BadRequestException('Esta parcela não aceita comprovante.');

        const administrador = this.casl.usuario.papel === 'ADMINISTRADOR';
        const novoStatus: StatusPagamento = administrador ? 'PAGO' : 'AGUARDANDO_CONFIRMACAO';
        const substituindo = pagamento.status === novoStatus;
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.pagamento.update({
                where: { id },
                data: {
                    comprovanteUrl,
                    status: novoStatus,
                    dataPagamento: administrador ? dayjs().format('DD/MM/YYYY') : null,
                },
            }),
            ...(pagamento.comprovanteUrl
                ? [
                      this.prisma.documento.deleteMany({
                          where: { eventoId: pagamento.eventoId, tipo: TIPO_DOCUMENTO_COMPROVANTE, url: pagamento.comprovanteUrl },
                      }),
                  ]
                : []),
            this.prisma.documento.create({
                data: {
                    eventoId: pagamento.eventoId,
                    enviadoPorId: this.casl.usuario.id,
                    nomeArquivo: `pagamento da parcela ${pagamento.numeroParcela}/${pagamento.totalParcelas} do evento ${pagamento.evento.nome}`,
                    tipo: TIPO_DOCUMENTO_COMPROVANTE,
                    url: comprovanteUrl,
                    visibilidade: ['CLIENTE', 'EQUIPE'],
                    criadoEm: agora,
                },
            }),
            substituindo
                ? registroHistorico(this.prisma, {
                      eventoId: pagamento.eventoId,
                      statusEvento: pagamento.evento.status,
                      usuario: this.casl.usuario,
                      partes: [`Comprovante do pagamento ${descreverParcela(pagamento)} substituído`],
                  })
                : this.historicoStatusPagamento(pagamento, pagamento.evento.status, pagamento.status, novoStatus),
        ]);
        return ocultarCartao(atualizado);
    }

    async cancelarComprovante(id: number) {
        const pagamento = await this.carregarParcela(id);
        this.exigirDonoOuAdministrador(pagamento);
        if (this.casl.usuario.papel !== 'CLIENTE') {
            throw new UnauthorizedException('Só o cliente do evento pode cancelar o envio do comprovante.');
        }
        if (pagamento.status !== 'AGUARDANDO_CONFIRMACAO') {
            throw new BadRequestException('Esta parcela não tem comprovante aguardando confirmação.');
        }
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.pagamento.update({
                where: { id },
                data: { status: 'PENDENTE', comprovanteUrl: null, dataPagamento: null },
            }),
            ...(pagamento.comprovanteUrl
                ? [
                      this.prisma.documento.deleteMany({
                          where: { eventoId: pagamento.eventoId, tipo: TIPO_DOCUMENTO_COMPROVANTE, url: pagamento.comprovanteUrl },
                      }),
                  ]
                : []),
            registroHistorico(this.prisma, {
                eventoId: pagamento.eventoId,
                statusEvento: pagamento.evento.status,
                usuario: this.casl.usuario,
                partes: [
                    `Status do pagamento ${descreverParcela(pagamento)}: ${NOMES_STATUS_PAGAMENTO.AGUARDANDO_CONFIRMACAO} → ${NOMES_STATUS_PAGAMENTO.PENDENTE}`,
                    'envio do comprovante cancelado pelo cliente',
                ],
            }),
        ]);
        return ocultarCartao(atualizado);
    }

    async aprovarComprovante(id: number) {
        const pagamento = await this.carregarParcela(id);
        this.exigirAdministrador();
        if (pagamento.status !== 'AGUARDANDO_CONFIRMACAO') {
            throw new BadRequestException('Esta parcela não tem comprovante aguardando confirmação.');
        }
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.pagamento.update({
                where: { id },
                data: { status: 'PAGO', dataPagamento: dayjs().format('DD/MM/YYYY') },
            }),
            this.historicoStatusPagamento(pagamento, pagamento.evento.status, 'AGUARDANDO_CONFIRMACAO', 'PAGO'),
        ]);
        return ocultarCartao(atualizado);
    }

    async recusarComprovante(id: number, motivo: string) {
        const pagamento = await this.carregarParcela(id);
        this.exigirAdministrador();
        if (pagamento.status !== 'AGUARDANDO_CONFIRMACAO') {
            throw new BadRequestException('Esta parcela não tem comprovante aguardando confirmação.');
        }
        const texto = motivo.trim();
        if (texto.length < 3) throw new BadRequestException('Informe o motivo da recusa (de 3 a 500 letras).');
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.pagamento.update({
                where: { id },
                data: { status: 'PENDENTE', comprovanteUrl: null, dataPagamento: null },
            }),
            this.prisma.documento.updateMany({
                where: { eventoId: pagamento.eventoId, tipo: TIPO_DOCUMENTO_COMPROVANTE, url: pagamento.comprovanteUrl ?? '' },
                data: {
                    tipo: TIPO_DOCUMENTO_COMPROVANTE_RECUSADO,
                    nomeArquivo: `Comprovante recusado da parcela ${pagamento.numeroParcela}/${pagamento.totalParcelas} do evento ${pagamento.evento.nome}: ${texto}`,
                },
            }),
            registroHistorico(this.prisma, {
                eventoId: pagamento.eventoId,
                statusEvento: pagamento.evento.status,
                usuario: this.casl.usuario,
                partes: [
                    `Status do pagamento ${descreverParcela(pagamento)}: ${NOMES_STATUS_PAGAMENTO.AGUARDANDO_CONFIRMACAO} → ${NOMES_STATUS_PAGAMENTO.PENDENTE} (comprovante recusado)`,
                    `motivo: ${texto}`,
                ],
            }),
        ]);
        return ocultarCartao(atualizado);
    }
}
