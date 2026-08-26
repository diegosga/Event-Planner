import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateItemEstoqueDto } from './dto/item-estoque.dto';

@Injectable()
export class ItemEstoqueService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateItemEstoqueDto) {
        return this.prisma.itemEstoque.create({ data });
    }

    async findAll() {
        return this.prisma.itemEstoque.findMany();
    }

    async findOne(id: number) {
        return this.prisma.itemEstoque.findUnique({ where: { id } });
    }

    async findByOrganizacao(organizacaoId: number) {
        return this.prisma.itemEstoque.findMany({ where: { organizacaoId } });
    }

    async update(id: number, data: CreateItemEstoqueDto) {
        return this.prisma.itemEstoque.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.itemEstoque.delete({ where: { id } });
    }
}
