import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { OrganizacaoResponseDto } from './dto/organizacao.dto';
import dayjs from 'dayjs';

@Injectable()
export class OrganizacaoService {
    constructor(private prisma: PrismaService) {}

    async create(data: OrganizacaoResponseDto) {
        const criadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const atualizadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const org = await this.prisma.organizacao.create({ data:{
            ...data,
            criadoEm,
            atualizadoEm
        }
         });
        return org;
    }

    async findAll() {
        return this.prisma.organizacao.findMany();
    }

    async findOne(id: number) {
        return this.prisma.organizacao.findUnique({ where: { id } });
    }

    async update(id: number, data: OrganizacaoResponseDto) {
        return this.prisma.organizacao.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.organizacao.delete({ where: { id } });
    }
}
