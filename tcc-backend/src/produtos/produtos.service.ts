import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { ProdutoDTO } from './dto/produto.dto';
@Injectable()
export class ProdutosService {
    constructor(private prisma: PrismaService) {}
    async create (data:ProdutoDTO){
        const produto = await this.prisma.produtos.create({
            data
        });
        return produto;
    }

    async createMany(data: ProdutoDTO[]){
        const produto = await this.prisma.produtos.createMany({
            data
        });
        return produto;
    }

    async findAll() {
        return this.prisma.produtos.findMany();
    }
    async delete(id: number) {
        const produto = await this.prisma.produtos.delete({
            where: { id },
        });
        return produto;
    }
    async update(id: number, data: ProdutoDTO) {
        const produto = await this.prisma.produtos.update({
            where: { id },
            data,
        });
        return produto;
    }
    async deleteAll(){
        return await this.prisma.produtos.deleteMany();
    }   
}
