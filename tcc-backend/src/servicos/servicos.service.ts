import { Injectable } from '@nestjs/common';
import { CreateServicoDto } from './dto/servicos.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import dayjs from 'dayjs';

@Injectable()
export class ServService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateServicoDto) {
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const serv = await this.prisma.servico.create({ data: { ...data, criadoEm: agora, atualizadoEm: agora } });
        return serv;
    }

    async createMany(data: CreateServicoDto[]) {
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const serv = await this.prisma.servico.createMany({ data: data.map((d) => ({ ...d, criadoEm: agora, atualizadoEm: agora })) });
        return serv;
    }

    async findAll() {
        return this.prisma.servico.findMany();
    }

    async findOne(id: number) {
        return this.prisma.servico.findUnique({ where: { id } });
    }

    async delete(id: number) {
        const serv = await this.prisma.servico.delete({ where: { id } });
        return serv;
    }

    async update(id: number, data: CreateServicoDto) {
        const serv = await this.prisma.servico.update({ where: { id }, data });
        return serv;
    }

    async deleteAll() {
        return await this.prisma.servico.deleteMany();
    }
}
