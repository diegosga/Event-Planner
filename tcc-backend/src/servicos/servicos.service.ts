import { Injectable, InternalServerErrorException} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import {ServDTO} from './dto/servicos.dto';
import { PrismaService } from 'src/prisma/prisma.service';
@Injectable()

export class ServService {

    constructor(private prisma: PrismaService) {}
    async create(data: ServDTO){
        const serv = await this.prisma.servicos.create({
         data
        });
    return serv;
}

    async createMany(data: ServDTO[]){
        const serv = await this.prisma.servicos.createMany({
         data
        });
    return serv;
}

    async findAll() {
        return this.prisma.servicos.findMany();
    }
    async delete(id: number) {
        const serv = await this.prisma.servicos.delete({
            where: { id },
        });
        return serv;
    }
    async update(id: number, data: ServDTO) {
        const serv = await this.prisma.servicos.update({
            where: { id },
            data,
        });
        return serv;
    }
    async deleteAll(){
        return await this.prisma.servicos.deleteMany();
    }

}
