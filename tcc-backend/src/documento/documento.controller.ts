import { Body, Controller, Delete, Get, Param, Post, Put, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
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

    // Arquivo enviado pelo navegador (campos: bucket, pasta e o arquivo); devolve o link para guardar no documento.
    @Post('arquivo')
    @UseInterceptors(FileInterceptor('arquivo', { limits: { fileSize: 10 * 1024 * 1024 } }))
    async enviarArquivo(
        @Body() dados: { bucket?: string; pasta?: string },
        @UploadedFile() arquivo?: Express.Multer.File,
    ) {
        return this.documentoService.enviarArquivo(dados?.bucket, dados?.pasta, arquivo);
    }

    @Get()
    async findAll() {
        return this.documentoService.findAll();
    }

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
