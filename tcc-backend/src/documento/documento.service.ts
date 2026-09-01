import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateDocumentoDto } from './dto/documento.dto';
import dayjs from 'dayjs';

@Injectable()
export class DocumentoService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateDocumentoDto) {
        return this.prisma.documento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } });
    }

    async findAll() {
        return this.prisma.documento.findMany();
    }

    async findOne(id: number) {
        return this.prisma.documento.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        return this.prisma.documento.findMany({ where: { eventoId } });
    }

    async findByTarefa(tarefaId: number) {
        return this.prisma.documento.findMany({ where: { tarefaId } });
    }

    async update(id: number, data: CreateDocumentoDto) {
        return this.prisma.documento.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.documento.delete({ where: { id } });
    }
}
