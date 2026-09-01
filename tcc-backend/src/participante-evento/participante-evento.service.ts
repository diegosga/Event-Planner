import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateParticipanteEventoDto } from './dto/participante-evento.dto';
import dayjs from 'dayjs';

@Injectable()
export class ParticipanteEventoService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateParticipanteEventoDto) {
        return this.prisma.participanteEvento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } });
    }

    async findAll() {
        return this.prisma.participanteEvento.findMany();
    }

    async findOne(id: number) {
        return this.prisma.participanteEvento.findUnique({ where: { id } });
    }

    

    async update(id: number, data: CreateParticipanteEventoDto) {
        return this.prisma.participanteEvento.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.participanteEvento.delete({ where: { id } });
    }
}
