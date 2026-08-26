import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateTarefaDto } from './dto/tarefa.dto';

@Injectable()
export class TarefaService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateTarefaDto) {
        return this.prisma.tarefa.create({ data });
    }

    async findAll() {
        return this.prisma.tarefa.findMany();
    }

    async findOne(id: number) {
        return this.prisma.tarefa.findUnique({ where: { id } });
    }

    async findByCronograma(cronogramaId: number) {
        return this.prisma.tarefa.findMany({ where: { cronogramaId } });
    }

    async findByResponsavel(responsavelId: number) {
        return this.prisma.tarefa.findMany({ where: { responsavelId } });
    }

    async update(id: number, data: CreateTarefaDto) {
        return this.prisma.tarefa.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.tarefa.delete({ where: { id } });
    }
}
