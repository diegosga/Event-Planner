import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateEventoDto } from './dto/eventos.dto';
import dayjs from 'dayjs';

@Injectable()
export class EventosService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateEventoDto) {
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const eventos = await this.prisma.evento.create({ data: { ...data, criadoEm: agora, atualizadoEm: agora } });
        return eventos;
    }

    async findAll() {
        return this.prisma.evento.findMany();
    }

    async findOne(id: number) {
        return this.prisma.evento.findUnique({ where: { id } });
    }

    async update(id: number, data: CreateEventoDto) {
        const eventos = await this.prisma.evento.update({ where: { id }, data });
        return eventos;
    }

    async delete(id: number) {
        const eventos = await this.prisma.evento.delete({ where: { id } });
        return eventos;
    }
}
