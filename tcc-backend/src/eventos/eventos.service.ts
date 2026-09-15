import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateEventoDto } from './dto/eventos.dto';
import { StatusEvento } from '@prisma/client';
import dayjs from 'dayjs';

export interface FiltrosEventos {
    clienteId?: number;
    participanteUsuarioId?: number;
}

// Máquina de estados do evento. Espelhada em TCC/src/lib/eventoFase.js
// (TRANSICOES_VALIDAS) para a UI poder decidir quais ações mostrar, mas a
// validação de verdade é sempre feita aqui, já que o endpoint PUT /eventos/:id
// aceita qualquer subconjunto de campos e não deve permitir pular fases.
const TRANSICOES_VALIDAS: Record<StatusEvento, StatusEvento[]> = {
    RASCUNHO: ['AGUARDANDO_APROVACAO', 'CANCELADO'],
    AGUARDANDO_APROVACAO: ['CONTRATADO', 'CANCELADO'],
    CONTRATADO: ['EM_PLANEJAMENTO', 'CANCELADO'],
    EM_PLANEJAMENTO: ['EM_EXECUCAO', 'CANCELADO'],
    EM_EXECUCAO: ['ENCERRADO', 'CANCELADO'],
    ENCERRADO: [],
    CANCELADO: [],
};

@Injectable()
export class EventosService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateEventoDto) {
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const eventos = await this.prisma.evento.create({ data: { ...data, criadoEm: agora, atualizadoEm: agora } });
        return eventos;
    }

    // clienteId -> usado pelo Cliente (só os próprios eventos).
    // participanteUsuarioId -> usado por Fornecedor/Técnico (só eventos em que participam).
    // Sem filtros -> usado por Organizador/Administrador (todos os eventos).
    async findAll(filtros: FiltrosEventos = {}) {
        const where: Record<string, unknown> = {};
        if (filtros.clienteId) where.clienteId = filtros.clienteId;
        if (filtros.participanteUsuarioId) {
            where.participantes = { some: { usuarioId: filtros.participanteUsuarioId } };
        }
        return this.prisma.evento.findMany({
            where,
            include: { cliente: { select: { id: true, nome: true } },
            itens: { include: { servico: true } }},
            orderBy: { dataEvento: 'desc' },
        });
    }

    async findOne(id: number) {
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
            },
        });
    }

    async update(id: number, data: CreateEventoDto) {
        if (data.status) {
            const atual = await this.prisma.evento.findUnique({ where: { id }, select: { status: true } });
            if (!atual) throw new NotFoundException('Evento não encontrado.');
            if (data.status !== atual.status && !TRANSICOES_VALIDAS[atual.status].includes(data.status)) {
                throw new BadRequestException(
                    `Transição de status inválida: ${atual.status} -> ${data.status}.`,
                );
            }
        }
        const eventos = await this.prisma.evento.update({ where: { id }, data });
        return eventos;
    }

    async delete(id: number) {
        const eventos = await this.prisma.evento.delete({ where: { id } });
        return eventos;
    }
}
