import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { HistoricoEventoService } from './historico-evento.service';
import { CreateHistoricoEventoDto } from './dto/historico-evento.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('historico-evento')
export class HistoricoEventoController {
    constructor(private readonly historicoEventoService: HistoricoEventoService) {}

    @Post()
    async create(@Body() data: CreateHistoricoEventoDto) {
        return this.historicoEventoService.create(data);
    }

    @Get()
    async findAll() {
        return this.historicoEventoService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.historicoEventoService.findOne(Number(id));
    }

    @Get('evento/:eventoId')
    async findByEvento(@Param('eventoId') eventoId: number) {
        return this.historicoEventoService.findByEvento(Number(eventoId));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateHistoricoEventoDto) {
        return this.historicoEventoService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.historicoEventoService.delete(Number(id));
    }
}
