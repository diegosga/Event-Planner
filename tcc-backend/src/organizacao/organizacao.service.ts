import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { OrganizacaoResponseDto } from './dto/organizacao.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

@Injectable()
export class OrganizacaoService {
    constructor(
        private prisma: PrismaService, 
        private casl:CaslAbilityService
    ) {}

    async create(data: OrganizacaoResponseDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Organizacao")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const id = data.id +1;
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
        const perm = this.casl.ability;
        if(!perm.can("read","Organizacao")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.organizacao.findMany();
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Organizacao")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.organizacao.findUnique({ where: { id } });
    }

    async update(id: number, data: OrganizacaoResponseDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Organizacao")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.organizacao.update({ where: { id }, data });
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Organizacao")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.organizacao.delete({ where: { id } });
    }
}
