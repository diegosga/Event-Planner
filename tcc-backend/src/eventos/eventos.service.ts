import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateEventoDto } from './dto/eventos.dto';
import { StatusEvento } from '@prisma/client';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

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
    // participanteUsuarioId -> usado por Fornecedor/Técnico (só eventos em que participam).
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
                historico: {
                    include: { usuario: { select: { id: true, nome: true, papel: true } } },
                    orderBy: { id: 'desc' },
                },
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
        
        const [eventos] = await this.prisma.$transaction([
            this.prisma.evento.update({ where: { id }, data: dado,include:{itens:true} }),

            this.prisma.historicoEvento.create({
                data: {
                    eventoId:atual.id,
                    usuarioId:this.casl.usuario.id,
                    statusNovo:dado.status ?? atual.status,
                    statusAnterior: atual.status,
                    observacao: dado.observacao,
                    criadoEm:dayjs().format('DD/MM/YYYY HH:mm:ss')
                },
            }),
            ...itensPorPessoa.map((item) =>
                this.prisma.itemEvento.update({
                    where: { id: item.id },
                    data: { total: item.precoUnitario * item.quantidade * qtdConv },
                }),
            ),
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
