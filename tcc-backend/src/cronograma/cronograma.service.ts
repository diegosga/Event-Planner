import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateCronogramaDto } from './dto/cronograma.dto';
import dayjs from 'dayjs';

@Injectable()
export class CronogramaService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateCronogramaDto) {
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        return this.prisma.cronograma.create({ data: { ...data, criadoEm: agora, atualizadoEm: agora } });
    }

    async findAll() {
        return this.prisma.cronograma.findMany();
    }

    async findOne(id: number) {
        return this.prisma.cronograma.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        return this.prisma.cronograma.findUnique({ where: { eventoId } });
    }

    async update(id: number, data: CreateCronogramaDto) {
        return this.prisma.cronograma.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.cronograma.delete({ where: { id } });
    }
}
