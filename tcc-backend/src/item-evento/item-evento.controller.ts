import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ItemEventoService } from './item-evento.service';
import { CreateItemEventoDto } from './dto/item-evento.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('itens-evento')
export class ItemEventoController {
    constructor(private readonly itemEventoService: ItemEventoService) {}

    @Post()
    async create(@Body() data: CreateItemEventoDto) {
        return this.itemEventoService.create(data);
    }

    @Get()
    async findAll() {
        return this.itemEventoService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.itemEventoService.findOne(Number(id));
    }

    @Get('evento/:eventoId')
    async findByEvento(@Param('eventoId') eventoId: number) {
        return this.itemEventoService.findByEvento(Number(eventoId));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateItemEventoDto) {
        return this.itemEventoService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.itemEventoService.delete(Number(id));
    }
}
