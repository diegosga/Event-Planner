import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateEventoDto } from './dto/eventos.dto';
import { StatusEvento } from '@prisma/client';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { usuarioPertenceAOrganizacaoProprietaria } from 'src/common/organizacao-proprietaria';
import { ocultarCartao } from 'src/pagamento/pagamento.service';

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
        const eventos = await this.prisma.$transaction(async (tx) => {
            const criado = await tx.evento.create({
                data: { ...data, criadoEm: agora, atualizadoEm: agora },
                include: { cliente: { select: { nome: true, documento: true, email:true,contato:true} } },
            });
            await tx.historicoEvento.create({data:{
                eventoId:criado.id,
                usuarioId:data.clienteId,
                statusNovo:data.status,
                observacao: data.observacao,
                criadoEm:agora

            }});
            if (data.contratoUrl) {
                await tx.documento.create({
                    data: {
                        eventoId: criado.id,
                        enviadoPorId: 1,
                        nomeArquivo: `${criado.nome} - ${criado.cliente.nome} - ${agora}`,
                        tipo: 'Primeiro contrato do evento',
                        url: data.contratoUrl,
                        visibilidade: ['CLIENTE', 'EQUIPE'],
                        criadoEm: agora,
                    },
                });
            }
            return criado;
        });
        return eventos;
    }

    // clienteId -> usado pelo Cliente (só os próprios eventos).
    // participanteUsuarioId -> usado por Fornecedor/Funcionário (só eventos em que participam).
    // Sem filtros -> usado por Administrador (todos os eventos).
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
            include: { cliente: { select: { id: true, nome: true,documento: true } },
            participantes:{select:{usuarioId:true, organizacaoId:true}},
            itens: { include: { servico: true, fornecedor: true } }},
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
        const evento = await this.prisma.evento.findUnique({
            where: { id },
            include: {
                cliente: { select: { id: true, nome: true, email: true,documento: true } },
                itens: { include: { servico: true, fornecedor: true } },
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
        return evento && { ...evento, pagamentos: evento.pagamentos.map(ocultarCartao) };
    }

    async update(id: number, dado: CreateEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const atual = await this.prisma.evento.findUnique({ where: { id }, include: { cliente: { select: { nome: true, documento: true, email:true,contato:true } } } });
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

    
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const novoContratoAssinado =
            dado.contratoAssinadoUrl && dado.contratoAssinadoUrl !== atual.contratoAssinadoUrl
                ? dado.contratoAssinadoUrl
                : undefined;
        const statusMudou = Boolean(dado.status && dado.status !== atual.status);
        const contratoRejeitado = (atual.status === 'AGUARDANDO_APROVACAO' && dado.status === 'RASCUNHO');
        const descricaoAlteracoes = descreverAlteracoes(atual, dado);
        const precisaRegistrarHistorico = statusMudou || Boolean(descricaoAlteracoes);

        const [eventos] = await this.prisma.$transaction([
            this.prisma.evento.update({ where: { id }, data: { ...dado, atualizadoEm: agora },include:{itens:{include:{fornecedor:true}},cliente:{select:{nome:true,documento: true, email:true,contato:true}}} }),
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
            ...(novoContratoAssinado
                ? [
                      this.prisma.documento.create({
                          data: {
                              eventoId: atual.id,
                              enviadoPorId: atual.clienteId,
                              nomeArquivo: `${dado.nome ?? atual.nome} - ${atual.cliente.nome} - ${agora}`,
                              tipo: 'Contrato assinado',
                              url: novoContratoAssinado,
                              visibilidade: ['CLIENTE', 'EQUIPE'],
                              criadoEm: agora,
                          },
                      }),
                  ]
                : []),
            ...(contratoRejeitado
                ? [
                      this.prisma.documento.deleteMany({
                          where: { eventoId: atual.id, tipo: 'Contrato assinado' },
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
