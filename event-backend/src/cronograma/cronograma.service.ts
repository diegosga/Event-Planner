import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateCronogramaDto } from './dto/cronograma.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

@Injectable()
export class CronogramaService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    async create(data: CreateCronogramaDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Cronograma")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        return this.prisma.cronograma.create({ data: { ...data, criadoEm: agora, atualizadoEm: agora } });
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","Cronograma")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.cronograma.findMany();
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Cronograma")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.cronograma.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Cronograma")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.cronograma.findUnique({ where: { eventoId } });
    }

    async update(id: number, data: CreateCronogramaDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Cronograma")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.cronograma.update({ where: { id }, data });
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Cronograma")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.cronograma.delete({ where: { id } });
    }
}
