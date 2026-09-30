import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateEventoDto } from './dto/eventos.dto';
import { StatusEvento } from '@prisma/client';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { usuarioPertenceAOrganizacaoProprietaria } from 'src/common/organizacao-proprietaria';

export interface FiltrosEventos {
    clienteId?: number;
    participanteUsuarioId?: number;
}

const TRANSICOES_VALIDAS: Record<StatusEvento, StatusEvento[]> = {
    RASCUNHO: ['AGUARDANDO_APROVACAO', 'CANCELADO'],
    AGUARDANDO_APROVACAO: ['CONTRATADO', 'RASCUNHO', 'CANCELADO'],
    CONTRATADO: ['EM_PLANEJAMENTO', 'CANCELADO'],
    EM_PLANEJAMENTO: ['EM_EXECUCAO', 'CANCELADO'],
    EM_EXECUCAO: ['ENCERRADO', 'CANCELADO'],
    ENCERRADO: [],
    CANCELADO: [],
};

// Campos do evento cuja mudança vale registrar no histórico, com o rótulo
// usado na descrição ("Nome: "A" → "B""). Status é tratado à parte
// (statusAnterior/statusNovo), por isso não entra aqui.
const CAMPOS_HISTORICO: Record<string, string> = {
    nome: 'Nome',
    quantidadeConvidados: 'Quantidade de convidados',
    local: 'Local',
    dataEvento: 'Data do evento',
    horarioInicio: 'Horário de início',
    horarioTermino: 'Horário de término',
    horarioMontagem: 'Horário de montagem',
    horarioDesmontagem: 'Horário de desmontagem',
    necessidadeAcessibilidade: 'Acessibilidade',
    detalhes: 'Detalhes',
    observacao: 'Observação',
    contratoUrl: 'Contrato',
    contratoAssinadoUrl: 'Contrato assinado',
};

// null/undefined e string vazia contam como "sem valor" — sem isso, salvar um
// campo nulo como "" (o que os formulários fazem o tempo todo) gerava uma
// entrada fantasma no histórico dizendo que o campo tinha mudado.
function normalizarParaComparacao(valor: unknown) {
    return valor === null || valor === undefined ? '' : valor;
}

function descreverAlteracoes(atual: Record<string, any>, dado: Record<string, any>): string | undefined {
    const alteracoes: string[] = [];
    for (const [campo, rotulo] of Object.entries(CAMPOS_HISTORICO)) {
        if (dado[campo] === undefined) continue;
        const valorAtual = normalizarParaComparacao(atual[campo]);
        const valorNovo = normalizarParaComparacao(dado[campo]);
        if (valorAtual === valorNovo) continue;

            if (campo === 'contratoAssinadoUrl'){

                alteracoes.push(valorNovo ? 'Contrato assinado enviado' : 'Assinatura removida');
                
                continue;
            }
            
            if (campo === 'contratoUrl') {
            alteracoes.push('Contrato atualizado');
            continue;
}           
            
            
        
        alteracoes.push(`${rotulo}: "${valorAtual || '—'}" → "${valorNovo || '—'}"`);
    }
    
    return alteracoes.length > 0 ? alteracoes.join('; ') : undefined;
}

@Injectable()
export class EventosService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    async create(data: CreateEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const eventos = await this.prisma.evento.create({ data: { ...data, criadoEm: agora, atualizadoEm: agora } });
        await this.prisma.historicoEvento.create({data:{
            eventoId:eventos.id,
            usuarioId:data.clienteId,
            statusNovo:data.status,
            observacao: data.observacao,
            criadoEm:agora

        }})
        return eventos;
    }

    // clienteId -> usado pelo Cliente (só os próprios eventos).
    // participanteUsuarioId -> usado por Fornecedor/Funcionário (só eventos em que participam).
    // Sem filtros -> usado por Organizador/Administrador (todos os eventos).
    async findAll(filtros: FiltrosEventos = {}) {
        const perm = this.casl.ability;
        if(!perm.can("read","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const where: Record<string, unknown> = {};
        if (filtros.clienteId) where.clienteId = filtros.clienteId;
        if (filtros.participanteUsuarioId) {
            where.participantes = { some: { usuarioId: filtros.participanteUsuarioId } };
        }
        return this.prisma.evento.findMany({
            where,
            include: { cliente: { select: { id: true, nome: true } },
            participantes:{select:{usuarioId:true, organizacaoId:true}},
            itens: { include: { servico: true } }},
            orderBy: { dataEvento: 'desc' },
        });
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        // O histórico do evento só é visível para quem trabalha na
        // organização proprietária da plataforma — os demais recebem o
        // evento sem esse campo.
        const podeVerHistorico = await usuarioPertenceAOrganizacaoProprietaria(this.prisma, this.casl.usuario);
        return this.prisma.evento.findUnique({
            where: { id },
            include: {
                cliente: { select: { id: true, nome: true, email: true } },
                itens: { include: { servico: true } },
                cronograma: {
                    include: {
                        tarefas: {
                            include: { responsavel: { select: { id: true, nome: true, papel: true } } },
                            orderBy: { id: 'asc' },
                        },
                    },
                },
                pagamentos: {
                    include: { registradoPor: { select: { id: true, nome: true } } },
                    orderBy: { id: 'asc' },
                },
                documentos: {
                    include: { enviadoPor: { select: { id: true, nome: true, papel: true } } },
                    orderBy: { id: 'desc' },
                },
                historico: podeVerHistorico
                    ? {
                          include: { usuario: { select: { id: true, nome: true, papel: true } } },
                          orderBy: { id: 'desc' },
                      }
                    : false,
            },
        });
    }

    async update(id: number, dado: CreateEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const atual = await this.prisma.evento.findUnique({ where: { id } });
        if (!atual) throw new NotFoundException('Evento não encontrado.');
        if (dado.status && dado.status !== atual.status && !TRANSICOES_VALIDAS[atual.status].includes(dado.status)) {
            throw new BadRequestException(
                `Transição de status inválida: ${atual.status} -> ${dado.status}.`,
            );
        }
        
        const qtdConv = dado.quantidadeConvidados ?? atual.quantidadeConvidados;
        const itensPorPessoa = await this.prisma.itemEvento.findMany({
            where: { eventoId: id, unidade: 'por pessoa' },
        });

        // Só registra uma entrada no histórico se algo realmente mudou —
        // evita duplicar "o mesmo estado" a cada vez que o evento é salvo
        // sem alterações. Quando o status não muda, a entrada não guarda
        // statusAnterior, então a tela mostra só o "estado atual" (em vez de
        // uma transição de X para X); a descrição diz o que foi alterado.
        const statusMudou = Boolean(dado.status && dado.status !== atual.status);
        const descricaoAlteracoes = descreverAlteracoes(atual, dado);
        const precisaRegistrarHistorico = statusMudou || Boolean(descricaoAlteracoes);

        const [eventos] = await this.prisma.$transaction([
            this.prisma.evento.update({ where: { id }, data: dado,include:{itens:true} }),
            ...itensPorPessoa.map((item) =>
                this.prisma.itemEvento.update({
                    where: { id: item.id },
                    data: { total: item.precoUnitario * item.quantidade * qtdConv },
                }),
            ),
            ...(precisaRegistrarHistorico
                ? [
                      this.prisma.historicoEvento.create({
                          data: {
                              eventoId: atual.id,
                              usuarioId: this.casl.usuario.id,
                              statusNovo: dado.status ?? atual.status,
                              statusAnterior: statusMudou ? atual.status : undefined,
                              observacao: descricaoAlteracoes,
                              criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
                          },
                      }),
                  ]
                : []),
        ]);

        return eventos;
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const eventos = await this.prisma.evento.delete({ where: { id } });
        return eventos;
    }
}
