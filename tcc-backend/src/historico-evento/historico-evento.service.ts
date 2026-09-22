import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateHistoricoEventoDto } from './dto/historico-evento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { usuarioPertenceAOrganizacaoProprietaria } from 'src/common/organizacao-proprietaria';

@Injectable()
export class HistoricoEventoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    private async exigirAcessoAoHistorico() {
        const podeVer = await usuarioPertenceAOrganizacaoProprietaria(this.prisma, this.casl.usuario);
        if (!podeVer) {
            throw new UnauthorizedException("Histórico disponível apenas para a organização proprietária");
        }
    }

    async create(data: CreateHistoricoEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","HistoricoEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.historicoEvento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } });
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","HistoricoEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        await this.exigirAcessoAoHistorico();
        return this.prisma.historicoEvento.findMany();
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","HistoricoEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        await this.exigirAcessoAoHistorico();
        return this.prisma.historicoEvento.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","HistoricoEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        await this.exigirAcessoAoHistorico();
        return this.prisma.historicoEvento.findMany({
            where: { eventoId },
            orderBy: { criadoEm: 'desc' },
        });
    }

    async update(id: number, data: CreateHistoricoEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","HistoricoEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.historicoEvento.update({ where: { id }, data });
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","HistoricoEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.historicoEvento.delete({ where: { id } });
    }
}
