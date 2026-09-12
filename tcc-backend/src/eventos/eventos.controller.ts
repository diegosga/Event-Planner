import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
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
    async findAll() {
        return this.eventosService.findAll();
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
