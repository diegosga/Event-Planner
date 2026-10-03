import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { DocumentoService } from './documento.service';
import { CreateDocumentoDto } from './dto/documento.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('documentos')
export class DocumentoController {
    constructor(private readonly documentoService: DocumentoService) {}

    @Post()
    async create(@Body() data: CreateDocumentoDto) {
        return this.documentoService.create(data);
    }

    @Get()
    async findAll() {
        return this.documentoService.findAll();
    }

    // Precisa vir antes de ':id', senão "meus" é tratado como id.
    @Get('meus')
    async findVisiveis() {
        return this.documentoService.findVisiveis();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.documentoService.findOne(Number(id));
    }

    @Get('evento/:eventoId')
    async findByEvento(@Param('eventoId') eventoId: number) {
        return this.documentoService.findByEvento(Number(eventoId));
    }

    @Get('tarefa/:tarefaId')
    async findByTarefa(@Param('tarefaId') tarefaId: number) {
        return this.documentoService.findByTarefa(Number(tarefaId));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateDocumentoDto) {
        return this.documentoService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.documentoService.delete(Number(id));
    }
}
