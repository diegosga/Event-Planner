import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { CronogramaService } from './cronograma.service';
import { CreateCronogramaDto } from './dto/cronograma.dto';

@Controller('cronogramas')
export class CronogramaController {
    constructor(private readonly cronogramaService: CronogramaService) {}

    @Post()
    async create(@Body() data: CreateCronogramaDto) {
        return this.cronogramaService.create(data);
    }

    @Get()
    async findAll() {
        return this.cronogramaService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.cronogramaService.findOne(Number(id));
    }

    @Get('evento/:eventoId')
    async findByEvento(@Param('eventoId') eventoId: number) {
        return this.cronogramaService.findByEvento(Number(eventoId));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateCronogramaDto) {
        return this.cronogramaService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.cronogramaService.delete(Number(id));
    }
}
