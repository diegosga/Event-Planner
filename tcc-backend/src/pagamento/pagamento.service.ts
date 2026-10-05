import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Prisma, StatusEvento, StatusPagamento } from '@prisma/client';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreatePagamentoDto, DadosCartaoDto } from './dto/pagamento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

// Dados do cartão guardados (criptografados) em Pagamento.dadosDoCartao.
// O CVV nunca é persistido — só é validado no momento do cadastro.
interface DadosCartao {
    numero: string;
    nome: string;
    validade: string;
}

// Formato do JSON salvo no banco. O "tag" é o código de autenticação do
// AES-GCM: se alguém alterar o conteúdo no banco, a descriptografia falha.
interface CartaoCriptografado {
    iv: string;
    tag: string;
    conteudo: string;
}

// A chave AES de 256 bits é o hash SHA-256 do segredo CARTAO_CHAVE do .env.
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

// O JSON criptografado nunca sai do backend: no lugar dele o frontend recebe
// só o necessário pra exibição (final do número, titular e validade).
export function ocultarCartao<T extends { dadosDoCartao?: unknown }>(pagamento: T) {
    const { dadosDoCartao, ...resto } = pagamento;
    if (!dadosDoCartao) return { ...resto, cartao: null };
    try {
        const { numero, nome, validade } = descriptografarCartao(dadosDoCartao as unknown as CartaoCriptografado);
        return { ...resto, cartao: { final: numero.slice(-4), nome, validade } };
    } catch {
        return { ...resto, cartao: null };
    }
}

// O cartão só pode ser cadastrado a partir da fase Contratado.
const STATUS_EVENTO_COM_CARTAO: StatusEvento[] = ['CONTRATADO', 'EM_PLANEJAMENTO', 'EM_EXECUCAO'];
// Parcelas que recebem o cartão: as sem método escolhido e as que já estão no cartão.
const PARCELA_DO_CARTAO: Prisma.PagamentoWhereInput = { OR: [{ metodo: null }, { metodo: 'Cartão' }] };

@Injectable()
export class PagamentoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    // Se o evento já tem débito automático, a nova parcela já nasce nele,
    // usando o mesmo cartão das demais.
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
        const pagamento = await this.prisma.pagamento.create({
            data: { ...(await this.comCartaoDoEvento(dto)), criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') },
        });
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
        // O cartão só é alterado pelas rotas próprias (salvarCartao/removerCartao/mudarMetodoParcela).
        const { dadosDoCartao: _ignorado, ...dto } = data as CreatePagamentoDto & { dadosDoCartao?: unknown };
        data = dto;
        if (!data.comprovanteUrl) {
            return ocultarCartao(await this.prisma.pagamento.update({ where: { id }, data }));
        }
        const atual = await this.prisma.pagamento.findUnique({ where: { id }, include: { evento: true } });
        if (!atual) throw new NotFoundException('Pagamento não encontrado.');
        const comprovanteNovo = data.comprovanteUrl !== atual.comprovanteUrl;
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
                              url: data.comprovanteUrl,
                              visibilidade: ['CLIENTE', 'EQUIPE'],
                              criadoEm: atual.criadoEm,
                          },
                      }),
                  ]
                : []),
        ]);
        return ocultarCartao(pagamento);
    }

    // Só o cliente dono do evento (ou o administrador) mexe no cartão, e só
    // a partir da fase Contratado.
    private async validarEventoDoCartao(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("update","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const evento = await this.prisma.evento.findUnique({ where: { id: eventoId } });
        if (!evento) throw new NotFoundException('Evento não encontrado.');
        if (this.casl.usuario.papel === 'CLIENTE' && evento.clienteId !== this.casl.usuario.id) {
            throw new UnauthorizedException("Processo não autorizado")
        }
       
    }

    // Cadastra ou troca o cartão. As parcelas não pagas sem método escolhido
    // (ou já no cartão) passam a usar o cartão; as pendentes entre elas vão
    // para débito automático. Parcelas em Pix/Boleto continuam como estão.
    async salvarCartao(eventoId: number, dados: DadosCartaoDto) {
        await this.validarEventoDoCartao(eventoId);
        const [mes, ano] = dados.validade.split('/');
        if (dayjs(`20${ano}-${mes}-01`).endOf('month').isBefore(dayjs())) {
            throw new BadRequestException('Cartão vencido.');
        }
        const dadosDoCartao = criptografarCartao({
            numero: dados.numero,
            nome: dados.nome.trim().toUpperCase(),
            validade: dados.validade,
        });
        const cartao = dadosDoCartao as unknown as Prisma.InputJsonValue;
        const [debito, atrasadas] = await this.prisma.$transaction([
            this.prisma.pagamento.updateMany({
                where: { eventoId, status: { in: ['PENDENTE', 'DEBITO_AUTOMATICO'] }, ...PARCELA_DO_CARTAO },
                data: { status: 'DEBITO_AUTOMATICO', metodo: 'Cartão', dadosDoCartao: cartao },
            }),
            // Atrasadas passam para o cartão, mas continuam marcadas como atrasadas.
            this.prisma.pagamento.updateMany({
                where: { eventoId, status: 'ATRASADO', ...PARCELA_DO_CARTAO },
                data: { metodo: 'Cartão', dadosDoCartao: cartao },
            }),
        ]);
        if (debito.count + atrasadas.count === 0) {
            throw new BadRequestException('Não há parcelas sem método de pagamento para cobrar no cartão.');
        }
        return this.findByEvento(eventoId);
    }

    // Remove o cartão do evento: todas as parcelas em débito automático voltam
    // para pendente e o cartão é apagado de todas elas.
    async removerCartao(eventoId: number) {
        await this.validarEventoDoCartao(eventoId);
        await this.prisma.pagamento.updateMany({
            where: { eventoId, status: 'DEBITO_AUTOMATICO' },
            data: { status: 'PENDENTE', metodo: null, dadosDoCartao: Prisma.DbNull },
        });
        return this.findByEvento(eventoId);
    }

    // Tira uma parcela específica do débito automático: ela volta para
    // pendente e o cartão é apagado só dela.
    async mudarMetodoParcela(id: number, metodo?: string) {
        const pagamento = await this.prisma.pagamento.findUnique({ where: { id } });
        if (!pagamento) throw new NotFoundException('Pagamento não encontrado.');
        await this.validarEventoDoCartao(pagamento.eventoId);
        
        return ocultarCartao(
            await this.prisma.pagamento.update({
                where: { id },
                data: { status: 'PENDENTE', metodo: metodo ?? null, dadosDoCartao: Prisma.DbNull },
            }),
        );
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return ocultarCartao(await this.prisma.pagamento.delete({ where: { id } }));
    }
}
