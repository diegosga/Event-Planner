import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Prisma, StatusEvento, StatusPagamento } from '@prisma/client';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreatePagamentoDto, DadosCartaoDto } from './dto/pagamento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { registroHistorico } from 'src/common/historico';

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

const STATUS_EVENTO_COM_CARTAO: StatusEvento[] = ['CONTRATADO', 'EM_PLANEJAMENTO', 'EM_EXECUCAO'];

const NOMES_STATUS_PAGAMENTO: Record<StatusPagamento, string> = {
    PENDENTE: 'Pendente',
    PAGO: 'Pago',
    ATRASADO: 'Atrasado',
    CANCELADO: 'Cancelado',
    DEBITO_AUTOMATICO: 'Débito automático',
};

interface ParcelaDescrita {
    eventoId: number;
    descricao?: string | null;
    numeroParcela?: number | null;
    totalParcelas?: number | null;
    valor: number;
}

function descreverParcela(p: ParcelaDescrita) {
    const parcela = p.numeroParcela ? `parcela ${p.numeroParcela}${p.totalParcelas ? `/${p.totalParcelas}` : ''}` : null;
    return [p.descricao && `"${p.descricao}"`, parcela, `R$ ${Number(p.valor).toFixed(2)}`].filter(Boolean).join(', ');
}

@Injectable()
export class PagamentoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    // Registra no histórico do evento a mudança de status de uma parcela, com data e hora.
    // Retorna a operação para entrar na mesma transação da alteração.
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
            where: { eventoId: data.eventoId, status: 'DEBITO_AUTOMATICO' },
            select: { dadosDoCartao: true },
        });
        if (!comCartao?.dadosDoCartao) return data;
        return {
            ...data,
            status: StatusPagamento.DEBITO_AUTOMATICO,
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
        // Parcela solicitada avulsa: o método fica a cargo do cliente, mesmo com cartão cadastrado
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
        return (await this.prisma.pagamento.findMany()).map(ocultarCartao);
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const pagamento = await this.prisma.pagamento.findUnique({ where: { id } });
        return pagamento && ocultarCartao(pagamento);
    }

    async findByEvento(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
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
            include: { evento: { select: { nome: true, status: true } } },
        });
        if (!atual) throw new NotFoundException('Pagamento não encontrado.');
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
        // Só salva o cartão do evento. Parcelas sem método continuam como estão; as que já
        // estão no cartão (e não foram pagas) passam a usar o cartão novo, sem mudar o status.
        await this.prisma.$transaction([
            this.prisma.evento.update({ where: { id: eventoId }, data: { cartaoSalvo: cartao } }),
            this.prisma.pagamento.updateMany({
                where: { eventoId, metodo: 'Cartão', status: { not: 'PAGO' }, dadosDoCartao: { not: Prisma.DbNull } },
                data: { dadosDoCartao: cartao },
            }),
        ]);
        return this.findByEvento(eventoId);
    }

    async removerCartao(eventoId: number) {
        const evento = await this.validarEventoDoCartao(eventoId);
        const emDebito = await this.prisma.pagamento.findMany({ where: { eventoId, status: 'DEBITO_AUTOMATICO' } });
        await this.prisma.$transaction([
            this.prisma.pagamento.updateMany({
                where: { id: { in: emDebito.map((p) => p.id) } },
                data: { status: 'PENDENTE', metodo: null, dadosDoCartao: Prisma.DbNull },
            }),
            this.prisma.evento.update({ where: { id: eventoId }, data: { cartaoSalvo: Prisma.DbNull } }),
            ...emDebito.map((p) => this.historicoStatusPagamento(p, evento.status, p.status, 'PENDENTE')),
        ]);
        return this.findByEvento(eventoId);
    }

    // Coloca uma parcela no cartão: com dados novos (que passam a ser o cartão salvo do evento)
    // ou reaproveitando o cartão já salvo, sem reinserir os dados.
    // pagarAgora quita a parcela na hora; senão ela fica agendada em débito automático.
    async cartaoNaParcela(id: number, dados?: DadosCartaoDto, pagarAgora = false) {
        const pagamento = await this.prisma.pagamento.findUnique({ where: { id } });
        if (!pagamento) throw new NotFoundException('Pagamento não encontrado.');
        if (pagamento.status === 'PAGO') throw new BadRequestException('Esta parcela já foi paga.');
        const evento = await this.validarEventoDoCartao(pagamento.eventoId);
        const cartao = dados
            ? criptografarCartaoValido(dados)
            : ((evento.cartaoSalvo ?? pagamento.dadosDoCartao) as Prisma.InputJsonValue | null);
        if (!cartao || !cartaoMascarado(cartao)) {
            throw new BadRequestException('Nenhum cartão salvo para este evento. Informe os dados do cartão.');
        }
        const novoStatus: StatusPagamento = pagarAgora
            ? 'PAGO'
            : pagamento.status === 'ATRASADO'
              ? 'ATRASADO'
              : 'DEBITO_AUTOMATICO';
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
            ...(dados ? [this.prisma.evento.update({ where: { id: evento.id }, data: { cartaoSalvo: cartao } })] : []),
            ...(novoStatus !== pagamento.status
                ? [this.historicoStatusPagamento(pagamento, evento.status, pagamento.status, novoStatus)]
                : []),
        ]);
        return ocultarCartao(atualizado);
    }

    async mudarMetodoParcela(id: number, metodo?: string) {
        const pagamento = await this.prisma.pagamento.findUnique({ where: { id } });
        if (!pagamento) throw new NotFoundException('Pagamento não encontrado.');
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
}
