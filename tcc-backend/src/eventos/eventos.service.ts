import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateEventoDto } from './dto/eventos.dto';
import { StatusEvento } from '@prisma/client';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { cartaoMascarado, ocultarCartao } from 'src/pagamento/pagamento.service';
import { recalcularValorEvento } from 'src/common/valor-evento';
import { WhatsappService } from 'src/whatsapp/whatsapp.service';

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
    contratoUrl: 'Contrato',
    contratoAssinadoUrl: 'Contrato assinado',
};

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



    async create(data: CreateEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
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
        let podeVerHistorico=false;
        if(!perm.can("read","Evento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        if(perm.can("read","HistoricoEvento")){
            podeVerHistorico = true;
        }
        const evento = await this.prisma.evento.findUnique({
            where: { id },
            omit: { cartaoSalvo: false },
            include: {
                cliente: { select: { id: true, nome: true, email: true,documento: true } },
                itens: { include: { servico: true, fornecedor: true } },
                cronograma: {
                    include: {
                        tarefas: {
                            include: { responsaveis: { select: { id: true, nome: true, papel: true } } },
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
        return { ...resto, cartao: cartaoMascarado(cartaoSalvo), pagamentos: evento.pagamentos.map(ocultarCartao) };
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
        const contratoEditado = (atual.contratoUrl!==dado.contratoUrl);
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
        if (!permitidoDeletar.includes(evento.status)) {
            throw new BadRequestException('Só é possível excluir eventos em rascunho, encerrados ou cancelados.');
        }

        return this.prisma.evento.delete({ where: { id } });
    }
}
