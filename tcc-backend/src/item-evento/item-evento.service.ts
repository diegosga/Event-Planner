import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateItemEventoDto } from './dto/item-evento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

@Injectable()
export class ItemEventoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    async create(data: CreateItemEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        if(data.unidade==="por pessoa"){
            const evento = await this.prisma.evento.findUnique({
                where:{
                    id:data.eventoId
                }
            })
            const qtdConvidado = evento!.quantidadeConvidados;
            const total = data.precoUnitario*qtdConvidado;
            return this.prisma.itemEvento.create({ data: { ...data,
                total:total,
                criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss')

            } })
        }



        return this.prisma.itemEvento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } });
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.itemEvento.findMany();
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.itemEvento.findUnique({ where: { id },
         });
    }

    async findByEvento(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.itemEvento.findMany({ where: { eventoId } });
    }

    async update(id: number, data: CreateItemEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.itemEvento.update({ where: { id }, data });
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.itemEvento.delete({ where: { id } });
    }
}
