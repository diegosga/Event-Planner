import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateHistoricoEventoDto } from './dto/historico-evento.dto';
import dayjs from 'dayjs';

@Injectable()
export class HistoricoEventoService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateHistoricoEventoDto) {
        return this.prisma.historicoEvento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } });
    }

    async findAll() {
        return this.prisma.historicoEvento.findMany();
    }

    async findOne(id: number) {
        return this.prisma.historicoEvento.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        return this.prisma.historicoEvento.findMany({
            where: { eventoId },
            orderBy: { criadoEm: 'desc' },
        });
    }

    async update(id: number, data: CreateHistoricoEventoDto) {
        return this.prisma.historicoEvento.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.historicoEvento.delete({ where: { id } });
    }
}
