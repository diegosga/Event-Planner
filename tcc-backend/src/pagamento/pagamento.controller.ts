import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { PagamentoService } from './pagamento.service';
import { CreatePagamentoDto } from './dto/pagamento.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('pagamentos')
export class PagamentoController {
    constructor(private readonly pagamentoService: PagamentoService) {}

    @Post()
    async create(@Body() data: CreatePagamentoDto) {
        return this.pagamentoService.create(data);
    }

    @Post('many')
    async createMany(@Body() data: CreatePagamentoDto[]) {
        return this.pagamentoService.createMany(data);
    }

    @Get()
    async findAll() {
        return this.pagamentoService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.pagamentoService.findOne(Number(id));
    }

    @Get('evento/:eventoId')
    async findByEvento(@Param('eventoId') eventoId: number) {
        return this.pagamentoService.findByEvento(Number(eventoId));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreatePagamentoDto) {
        return this.pagamentoService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.pagamentoService.delete(Number(id));
    }
}
