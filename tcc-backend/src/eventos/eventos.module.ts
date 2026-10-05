import { Module } from '@nestjs/common';
import { EventosController } from './eventos.controller';
import { PrismaService } from 'src/prisma/prisma.service';
import { EventosService } from './eventos.service';
import { DocumentoModule } from 'src/documento/documento.module';

@Module({
    imports: [DocumentoModule],
    providers: [EventosService, PrismaService],
    controllers: [EventosController],
})
export class EventosModule {}
