import { Injectable, InternalServerErrorException} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import {ProdEServDTO} from './dto/prod_e_serv.dto';
import { PrismaService } from 'src/prisma/prisma.service';
@Injectable()

export class ProdEServService {

    constructor(private prisma: PrismaService) {}
    async create(data: ProdEServDTO){
        const prodEServ = await this.prisma.prod_e_serv.create({
         data
        });
    return prodEServ;
}
    async findAll() {
        return this.prisma.prod_e_serv.findMany();
    }
    async delete(id: number) {
        const prodEServ = await this.prisma.prod_e_serv.delete({
            where: { id },
        });
        return prodEServ;
    }
    async update(id: number, data: ProdEServDTO) {
        const prodEServ = await this.prisma.prod_e_serv.update({
            where: { id },
            data,
        });
        return prodEServ;
    }

}
