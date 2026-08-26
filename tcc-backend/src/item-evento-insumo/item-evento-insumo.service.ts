import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateItemEventoInsumoDto } from './dto/item-evento-insumo.dto';

@Injectable()
export class ItemEventoInsumoService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateItemEventoInsumoDto) {
        return this.prisma.itemEventoInsumo.create({ data });
    }

    async findAll() {
        return this.prisma.itemEventoInsumo.findMany();
    }

    async findOne(id: number) {
        return this.prisma.itemEventoInsumo.findUnique({ where: { id } });
    }

    async findByItemEvento(itemEventoId: number) {
        return this.prisma.itemEventoInsumo.findMany({ where: { itemEventoId } });
    }

    async update(id: number, data: CreateItemEventoInsumoDto) {
        return this.prisma.itemEventoInsumo.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.itemEventoInsumo.delete({ where: { id } });
    }
}
