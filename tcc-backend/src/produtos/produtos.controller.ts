import { Body, Controller, Delete, Get, Post, Put, Param } from '@nestjs/common';
import { ProdutosService } from './produtos.service';
import type{ ProdutoDTO } from './dto/produto.dto';

@Controller('prod')
export class ProdutosController {
    constructor(private produtosService: ProdutosService) {}
    @Post()
    async create(@Body() data: ProdutoDTO) {
        return this.produtosService.create(data);
    }
    @Post('many')
    async createMany(@Body() data: ProdutoDTO[]) {
        return this.produtosService.createMany(data);
    }
    @Get()
    async findAll() {
        return this.produtosService.findAll();
    }
    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.produtosService.delete(Number(id));
    }
    @Put(':id')
    async update(@Param('id') id: number, @Body() data: ProdutoDTO) {
        return this.produtosService.update(Number(id), data);
    }
    @Delete()
    async deleteAll(){
        return this.produtosService.deleteAll();
    }

}
