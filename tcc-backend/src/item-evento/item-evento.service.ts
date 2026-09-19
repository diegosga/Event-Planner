import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateItemEventoDto } from './dto/item-evento.dto';
import dayjs from 'dayjs';

@Injectable()
export class ItemEventoService {
    constructor(private prisma: PrismaService) {}

    async create(data: CreateItemEventoDto) {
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
        return this.prisma.itemEvento.findMany();
    }

    async findOne(id: number) {
        return this.prisma.itemEvento.findUnique({ where: { id },
         });
    }

    async findByEvento(eventoId: number) {
        return this.prisma.itemEvento.findMany({ where: { eventoId } });
    }

    async update(id: number, data: CreateItemEventoDto) {
        return this.prisma.itemEvento.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.itemEvento.delete({ where: { id } });
    }
}
