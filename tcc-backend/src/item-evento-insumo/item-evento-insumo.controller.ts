import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ItemEventoInsumoService } from './item-evento-insumo.service';
import { CreateItemEventoInsumoDto } from './dto/item-evento-insumo.dto';

@Controller('item-evento-insumos')
export class ItemEventoInsumoController {
    constructor(private readonly itemEventoInsumoService: ItemEventoInsumoService) {}

    @Post()
    async create(@Body() data: CreateItemEventoInsumoDto) {
        return this.itemEventoInsumoService.create(data);
    }

    @Get()
    async findAll() {
        return this.itemEventoInsumoService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.itemEventoInsumoService.findOne(Number(id));
    }

    @Get('item-evento/:itemEventoId')
    async findByItemEvento(@Param('itemEventoId') itemEventoId: number) {
        return this.itemEventoInsumoService.findByItemEvento(Number(itemEventoId));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateItemEventoInsumoDto) {
        return this.itemEventoInsumoService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.itemEventoInsumoService.delete(Number(id));
    }
}
