import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateMensagemDto } from './dto/mensagem.dto';

@Injectable()
export class MensagemService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateMensagemDto) {
        return this.prisma.mensagem.create({ data });
    }

    async findAll() {
        return this.prisma.mensagem.findMany();
    }

    async findOne(id: number) {
        return this.prisma.mensagem.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        return this.prisma.mensagem.findMany({
            where: { eventoId },
            orderBy: { criadoEm: 'desc' },
        });
    }

    async findByTarefa(tarefaId: number) {
        return this.prisma.mensagem.findMany({
            where: { tarefaId },
            orderBy: { criadoEm: 'desc' },
        });
    }

    async update(id: number, data: CreateMensagemDto) {
        return this.prisma.mensagem.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.mensagem.delete({ where: { id } });
    }
}
