import { Body, Controller, Delete, Get, Post, Put, Param } from '@nestjs/common';
import type { ServDTO } from './dto/servicos.dto';
import { ServService } from './servicos.service';

@Controller('servicos')
export class ServController {
    constructor(private readonly servService: ServService) {}
    @Post()

    async create(@Body() data: ServDTO) {
        return this.servService.create(data);
    }
    
    @Post('many')
    async createMany(@Body() data: ServDTO[]) {
        return this.servService.createMany(data);
    }
    @Get()
    async findAll() {
        return this.servService.findAll();
    }
    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.servService.delete(Number(id));
    }
    @Put(':id')
    async update(@Param('id') id: number, @Body() data: ServDTO) {
        return this.servService.update(Number(id), data);
    }
    @Delete()
    async deleteAll(){
        return this.servService.deleteAll();
    }
    
}



