import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { EventosService } from './eventos.service';
import type { EventosDTO } from './dto/eventos.dto';

@Controller('eventos')
export class EventosController {
        constructor(private readonly eventosService: EventosService) {}
        @Post()
        async create(@Body() data: EventosDTO) {
            return this.eventosService.create(data);
        }
        @Delete(':id')
        async delete(@Param('id') id: number) {
            return this.eventosService.delete(id);
        }
        @Get()
        async findAll() {
            return this.eventosService.findAll();
        }
        @Put(':id')
        async update(@Param('id') id: number, @Body() data: EventosDTO) {
            return this.eventosService.update(id, data);
        }
        
}
