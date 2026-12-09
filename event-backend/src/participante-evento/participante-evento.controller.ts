import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ParticipanteEventoService } from './participante-evento.service';
import { CreateParticipanteEventoDto } from './dto/participante-evento.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('participantes-evento')
export class ParticipanteEventoController {
    constructor(private readonly participanteEventoService: ParticipanteEventoService) {}

    @Post()
    async create(@Body() data: CreateParticipanteEventoDto) {
        return this.participanteEventoService.create(data);
    }

    @Get()
    async findAll() {
        return this.participanteEventoService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.participanteEventoService.findOne(Number(id));
    }



    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateParticipanteEventoDto) {
        return this.participanteEventoService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.participanteEventoService.delete(Number(id));
    }
}
