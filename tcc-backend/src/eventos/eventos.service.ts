import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateEventoDto } from './dto/eventos.dto';
import { Prisma, StatusEvento } from '@prisma/client';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { cartaoMascarado, ocultarCartao } from 'src/pagamento/pagamento.service';
import { recalcularValorEvento } from 'src/common/valor-evento';
import { WhatsappService } from 'src/whatsapp/whatsapp.service';
import { calcularDataInicio, calcularDataTermino, formatarDataTermino } from 'src/common/data-termino';
import { quitarPagamentosAutomaticos } from 'src/common/pagamento-automatico';
import { enviarDocumentoHtml } from 'src/common/documentos-storage';
import {
    abrirAditivo,
    aditivoPendente,
    descartarAditivoSeVazio,
    descricaoAditivo,
    STATUS_ACEITAM_ADITIVO,
} from 'src/common/aditivo';

const EM_ADITIVO: StatusEvento[] = [...STATUS_ACEITAM_ADITIVO, StatusEvento.AGUARDANDO_ADITIVO];

const TIPO_PRIMEIRO_CONTRATO = 'Primeiro contrato do evento';

// Local sem espaço definido: não dá para saber se coincide com outro evento.
const LOCAL_SEM_CONFLITO = 'Outro (descrever nas observações)';

export interface HorarioNoLocal {
    local: string;
    dataEvento: string;
    horarioInicio: string;
    horarioTermino: string;
}

export interface FiltrosEventos {
    clienteId?: number;
    participanteUsuarioId?: number;
}

const TRANSICOES_VALIDAS: Record<StatusEvento, StatusEvento[]> = {
    RASCUNHO: ['AGUARDANDO_APROVACAO', 'CANCELADO'],
    AGUARDANDO_APROVACAO: ['CONTRATADO', 'RASCUNHO', 'CANCELADO'],
    CONTRATADO: ['EM_PLANEJAMENTO', 'CANCELADO'],
    EM_PLANEJAMENTO: ['EM_EXECUCAO', 'CANCELADO'],
    // O encerramento só acontece sozinho, depois da data de término (finalizarEventosVencidos).
    EM_EXECUCAO: ['CANCELADO'],
    // Entrada e saída deste status ficam a cargo do fluxo do aditivo (itens e confirmação da assinatura).
    AGUARDANDO_ADITIVO: ['CANCELADO'],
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
    contratoUrl: 'Contrato',
    contratoAssinadoUrl: 'Contrato assinado',
};

const STATUS_FINALIZADOS: StatusEvento[] = [StatusEvento.ENCERRADO, StatusEvento.CANCELADO];
// Só no rascunho o cliente cancela na hora; a partir do envio do contrato assinado ele pede e a organização aprova.
const STATUS_CANCELAMENTO_DIRETO: StatusEvento[] = [StatusEvento.RASCUNHO];
// O pedido de cancelamento não tem campo próprio: vale o último registro dele no histórico do evento.
const OBS_CANCELAMENTO_SOLICITADO = 'Cancelamento solicitado pelo cliente: ';
const OBS_CANCELAMENTO_APROVADO = 'Cancelamento aprovado pela organização';
const OBS_CANCELAMENTO_RECUSADO = 'Cancelamento recusado pela organização';
type PedidoDeCancelamento = { cancelamentoSolicitadoEm: string | null; cancelamentoMotivo: string | null };
const SEM_PEDIDO: PedidoDeCancelamento = { cancelamentoSolicitadoEm: null, cancelamentoMotivo: null };
const STATUS_CONTRATADOS: StatusEvento[] = [
    StatusEvento.CONTRATADO,
    StatusEvento.EM_PLANEJAMENTO,
    StatusEvento.EM_EXECUCAO,
    StatusEvento.AGUARDANDO_ADITIVO,
];
// Usuário ao qual são atribuídas as mudanças automáticas de status no histórico
const USUARIO_SISTEMA_ID = 1;

const permitidoDeletar: StatusEvento[] = [
    StatusEvento.RASCUNHO,
    StatusEvento.ENCERRADO,
    StatusEvento.CANCELADO,
];

function normalizarParaComparacao(valor: unknown) {
    return valor === null || valor === undefined ? '' : valor;
}

const CAMPOS_IGNORADOS_NA_COMPARACAO = new Set(['cartaoSalvo', 'criadoEm', 'atualizadoEm']);

function valorComparavel(valor: unknown) {
    const normalizado = normalizarParaComparacao(valor);
    return typeof normalizado === 'object' ? JSON.stringify(normalizado) : String(normalizado);
}

function houveAlteracao(atual: Record<string, any>, dado: Record<string, any>): boolean {
    return Object.entries(dado).some(([campo, valorNovo]) => {
        if (valorNovo === undefined) return false;
        if (CAMPOS_IGNORADOS_NA_COMPARACAO.has(campo)) return false;
        if (!(campo in atual)) return false;
        return valorComparavel(atual[campo]) !== valorComparavel(valorNovo);
    });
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
    constructor(private prisma: PrismaService, 
        private casl: CaslAbilityService
    ,private whatsapp: WhatsappService) {}

    private async mensagem(usuarioId:number,montarMensagem: (nomeUsuario:string) => string){
        try {
            const usuario = await this.prisma.usuario.findUnique({
                where: {  id: usuarioId, vaiReceberNovidades: true },
                select: { id: true,nome: true, contato: true, whatsappJid: true },
            });
            if (!usuario) return;
            await this.whatsapp.enviarParaUsuario(usuario, montarMensagem(usuario.nome));
        } catch (error) {
            console.error('Erro ao avisar novidade por WhatsApp:', error);
        }
    }
    private async agradecerTerComprado(usuarioId: number) {
        const usuario = await this.prisma.usuario.findUnique({
            where: { id: usuarioId },
            select: { nome: true },
        });
        if (!usuario) return;
        void this.mensagem(usuarioId, (nomeUsuario) =>
            `Olá ${nomeUsuario}, agradecemos por ter adquirido um serviço conosco 😄😁😊 esperamos que seu evento seja incrível!`,
        );
    }



    // Após a data de término: eventos contratados são encerrados; os demais, cancelados.
    private async finalizarEventosVencidos(where: Record<string, unknown> = {}) {
        const pendentes = await this.prisma.evento.findMany({
            where: { ...where, status: { notIn: STATUS_FINALIZADOS } },
            select: { id: true, status: true, dataEvento: true, horarioInicio: true, horarioTermino: true },
        });
        const agora = dayjs();
        const vencidos = pendentes.filter((evento) => {
            const dataTermino = calcularDataTermino(evento);
            return dataTermino !== null && agora.isAfter(dataTermino);
        });
        if (vencidos.length === 0) return;

        const criadoEm = agora.format('DD/MM/YYYY HH:mm:ss');
        await this.prisma.$transaction(
            vencidos.flatMap((evento) => {
                const contratado = STATUS_CONTRATADOS.includes(evento.status);
                const statusNovo = contratado ? StatusEvento.ENCERRADO : StatusEvento.CANCELADO;
                return [
                    this.prisma.evento.update({
                        where: { id: evento.id },
                        data: { status: statusNovo, atualizadoEm: criadoEm },
                    }),
                    this.prisma.historicoEvento.create({
                        data: {
                            eventoId: evento.id,
                            usuarioId: USUARIO_SISTEMA_ID,
                            statusAnterior: evento.status,
                            statusNovo,
                            observacao: contratado
                                ? 'Evento encerrado automaticamente após a data de término'
                                : 'Evento cancelado automaticamente: a data de término passou sem contratação',
                            criadoEm,
                        },
                    }),
                ];
            }),
        );
    }

    // Outro evento ativo no mesmo local com horário que se sobrepõe ao informado (considera eventos que viram a noite).
    private async eventoNoMesmoHorario(horario: HorarioNoLocal, ignorarId?: number) {
        if (!horario.local || horario.local === LOCAL_SEM_CONFLITO) return null;
        const inicio = calcularDataInicio(horario);
        const fim = calcularDataTermino(horario);
        if (!inicio || !fim) return null;
        const outros = await this.prisma.evento.findMany({
            where: {
                local: horario.local,
                status: { notIn: STATUS_FINALIZADOS },
                ...(ignorarId ? { id: { not: ignorarId } } : {}),
            },
            select: { local: true, dataEvento: true, horarioInicio: true, horarioTermino: true },
        });
        return (
            outros.find((outro) => {
                const outroInicio = calcularDataInicio(outro);
                const outroFim = calcularDataTermino(outro);
                // Conflita se pegar o início, o término ou qualquer horário entre os dois (encostar também conta).
                return outroInicio && outroFim && !inicio.isAfter(outroFim) && !outroInicio.isAfter(fim);
            }) ?? null
        );
    }

    // Não revela de quem é o outro evento, só o horário ocupado.
    private mensagemDeConflito(conflito: HorarioNoLocal) {
        return `Não é possível criar o evento: já existe um evento agendado no local "${conflito.local}" em ${conflito.dataEvento}, das ${conflito.horarioInicio} às ${conflito.horarioTermino}. Escolha outro dia, horário ou local.`;
    }

    async verificarDisponibilidade(horario: HorarioNoLocal, ignorarId?: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const conflito = await this.eventoNoMesmoHorario(horario, ignorarId);
        return conflito ? { disponivel: false, mensagem: this.mensagemDeConflito(conflito) } : { disponivel: true, mensagem: null };
    }

    private async exigirHorarioLivre(horario: HorarioNoLocal, ignorarId?: number) {
        const conflito = await this.eventoNoMesmoHorario(horario, ignorarId);
        if (conflito) throw new BadRequestException(this.mensagemDeConflito(conflito));
    }

    async create(data: CreateEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        await this.exigirHorarioLivre(data);
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const eventos = await this.prisma.$transaction(async (tx) => {
            const criado = await tx.evento.create({
                data: { ...data, cartaoSalvo: undefined, criadoEm: agora, atualizadoEm: agora },
                include: { cliente: { select: { nome: true, documento: true, email:true,contato:true} } },
            });
            await tx.historicoEvento.create({data:{
                eventoId:criado.id,
                usuarioId:data.clienteId,
                statusNovo:data.status,
                observacao: "Evento criado",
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
            this.agradecerTerComprado(data.clienteId);
            return criado;
        });
        return eventos;
    }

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
        await this.finalizarEventosVencidos(where);
        const eventos = await this.prisma.evento.findMany({
            where,
            include: { cliente: { select: { id: true, nome: true,documento: true } },
            participantes:{select:{usuarioId:true, organizacaoId:true}},
            itens: { include: { servico: true, fornecedor: true } }},
            orderBy: { dataEvento: 'desc' },
        });
        const pedidos = await this.pedidosDeCancelamento(eventos);
        return eventos.map((evento) => ({ ...evento, ...(pedidos.get(evento.id) ?? SEM_PEDIDO), dataTermino: formatarDataTermino(evento) }));
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        let podeVerHistorico=false;
        if(!perm.can("read","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        if(perm.can("read","HistoricoEvento")){
            podeVerHistorico = true;
        }
        await this.finalizarEventosVencidos({ id });
        await quitarPagamentosAutomaticos(this.prisma, { eventoId: id });
        const evento = await this.prisma.evento.findUnique({
            where: { id },
            omit: { cartaoSalvo: false },
            include: {
                cliente: { select: { id: true, nome: true, email: true,documento: true, contato: true } },
                itens: { include: { servico: true, fornecedor: true } },
                aditivos: { orderBy: { numero: 'asc' }, include: { alteracoes: true } },
                cronograma: {
                    include: {
                        tarefas: {
                            include: { responsaveis: { select: { id: true, nome: true, papel: true, cargo: true } } },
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
        if (!evento) return evento;
        const { cartaoSalvo, ...resto } = evento;
        // Organização dona do sistema, que aparece como prestadora nos aditivos.
        const prestador = await this.prisma.organizacao.findUnique({
            where: { id: 1 },
            select: { nome: true, documento: true, contato: true },
        });
        return {
            ...resto,
            prestador,
            ...(await this.pedidoDeCancelamento(evento)),
            dataTermino: formatarDataTermino(evento),
            cartao: cartaoMascarado(cartaoSalvo),
            pagamentos: evento.pagamentos.map(ocultarCartao),
        };
    }

    // Guarda o novo número de convidados no aditivo pendente (ou cria um). Voltar ao número atual tira a
    // mudança do aditivo. Retorna true quando a mudança foi tratada pelo aditivo (não vale na hora).
    private async convidadosPorAditivo(atual: { id: number; status: StatusEvento; quantidadeConvidados: number }, novo: number) {
        if (!EM_ADITIVO.includes(atual.status)) return false;
        const porPessoa = await this.prisma.itemEvento.count({ where: { eventoId: atual.id, unidade: 'por pessoa' } });
        if (porPessoa === 0) return false;
        if (!Number.isInteger(novo) || novo < 1) throw new BadRequestException('Informe a quantidade de convidados.');

        const pendente = await aditivoPendente(this.prisma, atual.id);
        const vigente = pendente?.quantidadeConvidadosNova ?? atual.quantidadeConvidados;
        if (novo === vigente) return true;
        if (pendente?.assinadoUrl) {
            throw new BadRequestException('Cancele o envio do aditivo assinado para alterar o número de convidados.');
        }
        const usuarioId = this.casl.usuario.id;
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const historico = (tx: Prisma.TransactionClient, observacao: string) =>
            tx.historicoEvento.create({
                data: { eventoId: atual.id, usuarioId, statusNovo: StatusEvento.AGUARDANDO_ADITIVO, observacao, criadoEm: agora },
            });

        await this.prisma.$transaction(async (tx) => {
            if (novo === atual.quantidadeConvidados) {
                if (!pendente) return;
                const semConvidados = await tx.aditivo.update({ where: { id: pendente.id }, data: { quantidadeConvidadosNova: null } });
                await historico(tx, `Número de convidados: ${vigente} → ${novo} (retirado do ${descricaoAditivo(pendente.numero)})`);
                await descartarAditivoSeVazio(tx, semConvidados, usuarioId, agora);
                return;
            }
            const aditivo = await abrirAditivo(tx, pendente, atual, usuarioId, agora);
            await tx.aditivo.update({ where: { id: aditivo.id }, data: { quantidadeConvidadosNova: novo } });
            await historico(tx, `Número de convidados: ${vigente} → ${novo} (no ${descricaoAditivo(aditivo.numero)})`);
        });
        return true;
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
        if (
            dado.status === StatusEvento.CANCELADO &&
            atual.status !== StatusEvento.CANCELADO &&
            this.casl.usuario.papel === 'CLIENTE' &&
            !STATUS_CANCELAMENTO_DIRETO.includes(atual.status)
        ) {
            throw new BadRequestException('Neste ponto o cancelamento precisa ser solicitado à organização, que decide se aprova.');
        }
        const novoHorario: HorarioNoLocal = {
            local: dado.local ?? atual.local,
            dataEvento: dado.dataEvento ?? atual.dataEvento,
            horarioInicio: dado.horarioInicio ?? atual.horarioInicio,
            horarioTermino: dado.horarioTermino ?? atual.horarioTermino,
        };
        const horarioMudou = (Object.keys(novoHorario) as (keyof HorarioNoLocal)[]).some((campo) => novoHorario[campo] !== atual[campo]);
        if (horarioMudou) await this.exigirHorarioLivre(novoHorario, id);
        
        // Na execução, com itens por pessoa, mudar os convidados muda valores contratados: vai para o aditivo.
        if (dado.quantidadeConvidados !== undefined && (await this.convidadosPorAditivo(atual, Number(dado.quantidadeConvidados)))) {
            const { quantidadeConvidados: _noAditivo, ...semConvidados } = dado;
            dado = semConvidados as CreateEventoDto;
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
        const contratoEditado = dado.contratoUrl !== undefined && atual.contratoUrl !== dado.contratoUrl;
        const descricaoAlteracoes = descreverAlteracoes(atual, dado);
        const precisaRegistrarHistorico = statusMudou || Boolean(descricaoAlteracoes);
        const eventoMudou = houveAlteracao(atual, dado);

        const [eventos] = await this.prisma.$transaction([
            this.prisma.evento.update({ where: { id }, data: { ...dado, cartaoSalvo: undefined, atualizadoEm: eventoMudou ? agora : undefined },include:{itens:{include:{fornecedor:true,servico:true}},cliente:{select:{nome:true,documento: true, email:true,contato:true}}} }),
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
                ...(
                   contratoEditado?
                   [this.prisma.documento.updateMany({
                    where:
                        {eventoId:id,tipo:'Primeiro contrato do evento'},
                        data:{
                            url:dado.contratoUrl,
                        }
                    
                   })]
                   :[] 
                ),
            ...(contratoRejeitado
                ? [
                      this.prisma.documento.deleteMany({
                          where: { eventoId: atual.id, tipo: 'Contrato assinado' },
                      }),
                  ]
                : []),
        ]);

        const valorProposto = await recalcularValorEvento(this.prisma, id);
        return valorProposto === undefined ? eventos : { ...eventos, valorProposto };
    }

    // Pedido de cancelamento aguardando resposta, por evento: o último registro dele no histórico, se for o próprio
    // pedido (aprovar ou recusar o encerra). Evento já encerrado ou cancelado não tem pedido pendente.
    private async pedidosDeCancelamento(eventos: { id: number; status: StatusEvento }[]) {
        const pedidos = new Map<number, PedidoDeCancelamento>();
        const ativos = eventos.filter((e) => !STATUS_FINALIZADOS.includes(e.status)).map((e) => e.id);
        if (ativos.length === 0) return pedidos;
        const registros = await this.prisma.historicoEvento.findMany({
            where: {
                eventoId: { in: ativos },
                OR: [OBS_CANCELAMENTO_SOLICITADO, OBS_CANCELAMENTO_APROVADO, OBS_CANCELAMENTO_RECUSADO].map((inicio) => ({
                    observacao: { startsWith: inicio },
                })),
            },
            orderBy: { id: 'asc' },
            select: { eventoId: true, observacao: true, criadoEm: true },
        });
        for (const registro of registros) {
            if (registro.observacao?.startsWith(OBS_CANCELAMENTO_SOLICITADO)) {
                pedidos.set(registro.eventoId, {
                    cancelamentoSolicitadoEm: registro.criadoEm,
                    cancelamentoMotivo: registro.observacao.slice(OBS_CANCELAMENTO_SOLICITADO.length).replace(/^"|"$/g, ''),
                });
            } else {
                pedidos.delete(registro.eventoId);
            }
        }
        return pedidos;
    }

    private async pedidoDeCancelamento(evento: { id: number; status: StatusEvento }) {
        return (await this.pedidosDeCancelamento([evento])).get(evento.id) ?? SEM_PEDIDO;
    }

    private textoDoPedido(valor: unknown, obrigatorio: boolean) {
        const texto = typeof valor === 'string' ? valor.trim().replace(/;/g, ',') : '';
        if (obrigatorio && (texto.length < 3 || texto.length > 500)) {
            throw new BadRequestException('Informe o motivo do cancelamento (de 3 a 500 letras).');
        }
        if (texto.length > 500) throw new BadRequestException('A justificativa pode ter até 500 letras.');
        return texto;
    }

    // Com o evento já em andamento, o cliente não cancela na hora: abre um pedido para a organização.
    async solicitarCancelamento(id: number, motivo: unknown) {
        const usuario = this.casl.usuario;
        if (!this.casl.ability.can('update', 'Evento') || usuario.papel !== 'CLIENTE') {
            throw new UnauthorizedException('Só o cliente do evento pode solicitar o cancelamento.');
        }
        const evento = await this.prisma.evento.findUnique({ where: { id } });
        if (!evento) throw new NotFoundException('Evento não encontrado.');
        if (evento.clienteId !== usuario.id) throw new UnauthorizedException('Só o cliente do evento pode solicitar o cancelamento.');
        if (STATUS_FINALIZADOS.includes(evento.status)) throw new BadRequestException('Este evento já foi encerrado ou cancelado.');
        if (STATUS_CANCELAMENTO_DIRETO.includes(evento.status)) {
            throw new BadRequestException('Neste ponto o evento pode ser cancelado direto, sem solicitação.');
        }
        if ((await this.pedidoDeCancelamento(evento)).cancelamentoSolicitadoEm) {
            throw new BadRequestException('Já existe um pedido de cancelamento aguardando a organização.');
        }
        const texto = this.textoDoPedido(motivo, true);

        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        await this.prisma.historicoEvento.create({
            data: {
                eventoId: id,
                usuarioId: usuario.id,
                statusNovo: evento.status,
                observacao: `${OBS_CANCELAMENTO_SOLICITADO}"${texto}"`,
                criadoEm: agora,
            },
        });
        return { id, status: evento.status, cancelamentoSolicitadoEm: agora, cancelamentoMotivo: texto };
    }

    // A organização (administrador) aprova, e o evento é cancelado, ou recusa, e ele segue como está.
    async responderCancelamento(id: number, aprovar: boolean, justificativa?: unknown) {
        const usuario = this.casl.usuario;
        if (!this.casl.ability.can('update', 'Evento') || usuario.papel !== 'ADMINISTRADOR') {
            throw new UnauthorizedException('Só a organização pode responder ao pedido de cancelamento.');
        }
        const evento = await this.prisma.evento.findUnique({ where: { id } });
        if (!evento) throw new NotFoundException('Evento não encontrado.');
        const pedido = await this.pedidoDeCancelamento(evento);
        if (!pedido.cancelamentoSolicitadoEm) {
            throw new BadRequestException('Não há pedido de cancelamento aguardando resposta neste evento.');
        }
        const motivoDaOrganizacao = this.textoDoPedido(justificativa, false);

        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const registro = this.prisma.historicoEvento.create({
            data: {
                eventoId: id,
                usuarioId: usuario.id,
                statusAnterior: aprovar ? evento.status : undefined,
                statusNovo: aprovar ? StatusEvento.CANCELADO : evento.status,
                observacao: aprovar
                    ? `${OBS_CANCELAMENTO_APROVADO} (pedido do cliente: "${pedido.cancelamentoMotivo}")`
                    : `${OBS_CANCELAMENTO_RECUSADO}${motivoDaOrganizacao ? `: "${motivoDaOrganizacao}"` : ''}`,
                criadoEm: agora,
            },
        });
        if (aprovar) {
            await this.prisma.$transaction([
                this.prisma.evento.update({ where: { id }, data: { status: StatusEvento.CANCELADO, atualizadoEm: agora } }),
                registro,
            ]);
        } else {
            await registro;
        }
        return { id, status: aprovar ? StatusEvento.CANCELADO : evento.status, ...SEM_PEDIDO };
    }

    // O administrador gera o contrato no detalhe do evento e o atualiza quando o rascunho muda;
    // o documento só muda quando ele pede (o HTML é montado no navegador, o envio é feito aqui).
    async salvarContrato(id: number, html: unknown) {
        const perm = this.casl.ability;
        if (!perm.can('update', 'Evento') || this.casl.usuario.papel !== 'ADMINISTRADOR') {
            throw new UnauthorizedException('Só a organização pode gerar o contrato.');
        }
        if (typeof html !== 'string' || html.length < 20) throw new BadRequestException('Contrato inválido.');
        const evento = await this.prisma.evento.findUnique({
            where: { id },
            include: { cliente: { select: { nome: true } } },
        });
        if (!evento) throw new NotFoundException('Evento não encontrado.');
        if (evento.status !== StatusEvento.RASCUNHO) {
            throw new BadRequestException('O contrato só pode ser gerado ou atualizado com o evento em rascunho.');
        }

        const url = await enviarDocumentoHtml(`contratos/${evento.clienteId}`, html, 'contrato');
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const documento = await this.prisma.documento.findFirst({ where: { eventoId: id, tipo: TIPO_PRIMEIRO_CONTRATO } });
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.evento.update({ where: { id }, data: { contratoUrl: url, atualizadoEm: agora } }),
            documento
                ? this.prisma.documento.update({ where: { id: documento.id }, data: { url } })
                : this.prisma.documento.create({
                      data: {
                          eventoId: id,
                          enviadoPorId: this.casl.usuario.id,
                          nomeArquivo: `${evento.nome} - ${evento.cliente.nome} - ${agora}`,
                          tipo: TIPO_PRIMEIRO_CONTRATO,
                          url,
                          visibilidade: ['CLIENTE', 'EQUIPE'],
                          criadoEm: agora,
                      },
                  }),
            this.prisma.historicoEvento.create({
                data: {
                    eventoId: id,
                    usuarioId: this.casl.usuario.id,
                    statusNovo: evento.status,
                    observacao: evento.contratoUrl ? 'Contrato atualizado' : 'Contrato gerado',
                    criadoEm: agora,
                },
            }),
        ]);
        return atualizado;
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const evento = await this.prisma.evento.findUnique({ where: { id } });
        if (!evento) throw new NotFoundException('Evento não encontrado.');
        if (this.casl.usuario.papel === 'CLIENTE' && evento.clienteId !== this.casl.usuario.id) {
            throw new UnauthorizedException("Processo não autorizado")
        }
        // O administrador exclui o evento em qualquer status; o cliente, só em rascunho, encerrado ou cancelado.
        if (this.casl.usuario.papel !== 'ADMINISTRADOR' && !permitidoDeletar.includes(evento.status)) {
            throw new BadRequestException('Só é possível excluir eventos em rascunho, encerrados ou cancelados.');
        }

        return this.prisma.evento.delete({ where: { id } });
    }
}
