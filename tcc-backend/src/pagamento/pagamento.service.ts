import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreatePagamentoDto } from './dto/pagamento.dto';

@Injectable()
export class PagamentoService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreatePagamentoDto) {
        return this.prisma.pagamento.create({ data });
    }

    async findAll() {
        return this.prisma.pagamento.findMany();
    }

    async findOne(id: number) {
        return this.prisma.pagamento.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        return this.prisma.pagamento.findMany({ where: { eventoId } });
    }

    async findByStatus(eventoId: number, status: string) {
        return this.prisma.pagamento.findMany({ where: { eventoId, status: status as any } });
    }

    async update(id: number, data: CreatePagamentoDto) {
        return this.prisma.pagamento.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.pagamento.delete({ where: { id } });
    }
}
