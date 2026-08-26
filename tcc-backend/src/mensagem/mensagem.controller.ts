import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { MensagemService } from './mensagem.service';
import { CreateMensagemDto } from './dto/mensagem.dto';

@Controller('mensagens')
export class MensagemController {
    constructor(private readonly mensagemService: MensagemService) {}

    @Post()
    async create(@Body() data: CreateMensagemDto) {
        return this.mensagemService.create(data);
    }

    @Get()
    async findAll() {
        return this.mensagemService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.mensagemService.findOne(Number(id));
    }

    @Get('evento/:eventoId')
    async findByEvento(@Param('eventoId') eventoId: number) {
        return this.mensagemService.findByEvento(Number(eventoId));
    }

    @Get('tarefa/:tarefaId')
    async findByTarefa(@Param('tarefaId') tarefaId: number) {
        return this.mensagemService.findByTarefa(Number(tarefaId));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateMensagemDto) {
        return this.mensagemService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.mensagemService.delete(Number(id));
    }
}
