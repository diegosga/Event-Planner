import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateTarefaDto } from './dto/tarefa.dto';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

@Injectable()
export class TarefaService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    async create(data: CreateTarefaDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.create({ data });
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.findMany();
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.findUnique({ where: { id } });
    }

    async findByCronograma(cronogramaId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.findMany({ where: { cronogramaId } });
    }

    async findByResponsavel(responsavelId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.findMany({ where: { responsavelId } });
    }

    async update(id: number, data: CreateTarefaDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.update({ where: { id }, data });
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.delete({ where: { id } });
    }
}
