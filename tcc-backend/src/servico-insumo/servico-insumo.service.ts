import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateServicoInsumoDto } from './dto/servico-insumo.dto';

@Injectable()
export class ServicoInsumoService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateServicoInsumoDto) {
        return this.prisma.servicoInsumo.create({ data });
    }

    async findAll() {
        return this.prisma.servicoInsumo.findMany();
    }

    async findOne(id: number) {
        return this.prisma.servicoInsumo.findUnique({ where: { id } });
    }

    async findByServico(servicoId: number) {
        return this.prisma.servicoInsumo.findMany({ where: { servicoId } });
    }

    async update(id: number, data: CreateServicoInsumoDto) {
        return this.prisma.servicoInsumo.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.servicoInsumo.delete({ where: { id } });
    }
}
