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

    // Usado pelo formulário para avisar, antes de enviar, que o local já está ocupado nesse dia e horário.
    @Get('disponibilidade')
    async verificarDisponibilidade(
        @Query('local') local: string,
        @Query('dataEvento') dataEvento: string,
        @Query('horarioInicio') horarioInicio: string,
        @Query('horarioTermino') horarioTermino: string,
        @Query('ignorarId') ignorarId?: string,
    ) {
        return this.eventosService.verificarDisponibilidade(
            { local, dataEvento, horarioInicio, horarioTermino },
            ignorarId ? Number(ignorarId) : undefined,
        );
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.eventosService.findOne(Number(id));
    }

    // Contrato gerado/atualizado pelo administrador (corpo: { html }).
    @Put(':id/contrato')
    async salvarContrato(@Param('id') id: number, @Body() data: { html?: unknown }) {
        return this.eventosService.salvarContrato(Number(id), data?.html);
    }

    // Pedido de cancelamento do cliente (corpo: { motivo }) e resposta da organização (recusar aceita { motivo }).
    @Post(':id/cancelamento')
    async solicitarCancelamento(@Param('id') id: number, @Body() data: { motivo?: unknown }) {
        return this.eventosService.solicitarCancelamento(Number(id), data?.motivo);
    }

    @Post(':id/cancelamento/aprovar')
    async aprovarCancelamento(@Param('id') id: number) {
        return this.eventosService.responderCancelamento(Number(id), true);
    }

    @Post(':id/cancelamento/recusar')
    async recusarCancelamento(@Param('id') id: number, @Body() data: { motivo?: unknown }) {
        return this.eventosService.responderCancelamento(Number(id), false, data?.motivo);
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
