import { Module } from '@nestjs/common';
import { DocumentoController } from './documento.controller';
import { DocumentoService } from './documento.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [DocumentoService, PrismaService],
    controllers: [DocumentoController],
    exports: [DocumentoService],
})
export class DocumentoModule {}
