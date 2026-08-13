import { Body, Controller, Delete, Get, Post, Put, Param } from '@nestjs/common';
import type { ProdEServDTO } from './dto/prod_e_serv.dto';
import { ProdEServService } from './prod_e_serv.service';

@Controller('prod-e-serv')
export class ProdEServController {
    constructor(private readonly prodEServService: ProdEServService) {}
    @Post()
    async create(@Body() data: ProdEServDTO) {
        return this.prodEServService.create(data);
    }
    @Get()
    async findAll() {
        return this.prodEServService.findAll();
    }
    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.prodEServService.delete(id);
    }
    @Put(':id')
    async update(@Param('id') id: number, @Body() data: ProdEServDTO) {
        return this.prodEServService.update(id, data);
    }
    
}



