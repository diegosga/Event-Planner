import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { EventosService } from './eventos.service';
import { CreateEventoDto } from './dto/eventos.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('eventos')
export class EventosController {
    constructor(private readonly eventosService: EventosService) {}

    @Post()
    async create(@Body() data: CreateEventoDto) {
        return this.eventosService.create(data);
    }

    // ?clienteId=  -> eventos de um cliente específico (tela do Cliente)
    // ?participanteUsuarioId= -> eventos em que o usuário participa (tela de Fornecedor/Funcionário)
    // sem query params -> todos os eventos (tela de Organizador/Administrador)
    @Get()
    async findAll(
        @Query('clienteId') clienteId?: string,
        @Query('participanteUsuarioId') participanteUsuarioId?: string,
    ) {
       
        return this.eventosService.findAll({
            clienteId: clienteId ? Number(clienteId) : undefined,
            participanteUsuarioId: participanteUsuarioId ? Number(participanteUsuarioId) : undefined,
        });
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.eventosService.findOne(Number(id));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateEventoDto) {
        return this.eventosService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.eventosService.delete(Number(id));
    }
}
