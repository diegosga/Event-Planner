import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateParticipanteEventoDto } from './dto/participante-evento.dto';

@Injectable()
export class ParticipanteEventoService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateParticipanteEventoDto) {
        return this.prisma.participanteEvento.create({ data });
    }

    async findAll() {
        return this.prisma.participanteEvento.findMany();
    }

    async findOne(id: number) {
        return this.prisma.participanteEvento.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        return this.prisma.participanteEvento.findMany({ where: { eventoId } });
    }

    async update(id: number, data: CreateParticipanteEventoDto) {
        return this.prisma.participanteEvento.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.participanteEvento.delete({ where: { id } });
    }
}
