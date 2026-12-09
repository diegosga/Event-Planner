import { Module } from '@nestjs/common';
import { EventosController } from './eventos.controller';
import { PrismaService } from 'src/prisma/prisma.service';
import { EventosService } from './eventos.service';
import { DocumentoModule } from 'src/documento/documento.module';
import { WhatsappModule } from 'src/whatsapp/whatsapp.module';

@Module({
    imports: [DocumentoModule, WhatsappModule],
    providers: [EventosService, PrismaService],
    controllers: [EventosController],
})
export class EventosModule {}
