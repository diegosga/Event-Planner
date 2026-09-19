import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreatePagamentoDto } from './dto/pagamento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

@Injectable()
export class PagamentoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    async create(data: CreatePagamentoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } });
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.findMany();
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.findMany({ where: { eventoId } });
    }

    async findByStatus(eventoId: number, status: string) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.findMany({ where: { eventoId, status: status as any } });
    }

    async update(id: number, data: CreatePagamentoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.update({ where: { id }, data });
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.delete({ where: { id } });
    }
}
