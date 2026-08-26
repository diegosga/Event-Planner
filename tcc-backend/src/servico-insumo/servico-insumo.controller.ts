import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ServicoInsumoService } from './servico-insumo.service';
import { CreateServicoInsumoDto } from './dto/servico-insumo.dto';

@Controller('servico-insumos')
export class ServicoInsumoController {
    constructor(private readonly servicoInsumoService: ServicoInsumoService) {}

    @Post()
    async create(@Body() data: CreateServicoInsumoDto) {
        return this.servicoInsumoService.create(data);
    }

    @Get()
    async findAll() {
        return this.servicoInsumoService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.servicoInsumoService.findOne(Number(id));
    }

    @Get('servico/:servicoId')
    async findByServico(@Param('servicoId') servicoId: number) {
        return this.servicoInsumoService.findByServico(Number(servicoId));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateServicoInsumoDto) {
        return this.servicoInsumoService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.servicoInsumoService.delete(Number(id));
    }
}
