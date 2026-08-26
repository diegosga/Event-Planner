import { Injectable } from '@nestjs/common';
import { CreateServicoDto } from './dto/servicos.dto';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class ServService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateServicoDto) {
        const serv = await this.prisma.servico.create({ data });
        return serv;
    }

    async createMany(data: CreateServicoDto[]) {
        const serv = await this.prisma.servico.createMany({ data });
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
