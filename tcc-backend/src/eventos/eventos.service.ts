import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import  { EventosDTO } from './dto/eventos.dto';

@Injectable()
export class EventosService {
    constructor(private prisma: PrismaService) {}
    async create(data:EventosDTO){
        const eventos = await this.prisma.eventos.create({
             data
        });
    return eventos;
}
    async findAll() {
        return this.prisma.eventos.findMany();
    }
    async delete(id: number) {
        const eventos = await this.prisma.eventos.delete({
            where: { id },
        });
        return eventos;
    }
    async update(id: number, data: EventosDTO) {
        const eventos = await this.prisma.eventos.update({
            data
            ,where: { id }
                 
        });
        return eventos;
    }
}
