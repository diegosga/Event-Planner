import { Module } from '@nestjs/common';
import { HistoricoEventoController } from './historico-evento.controller';
import { HistoricoEventoService } from './historico-evento.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [HistoricoEventoService, PrismaService],
    controllers: [HistoricoEventoController],
})
export class HistoricoEventoModule {}
