import { Module } from '@nestjs/common';
import { ParticipanteEventoController } from './participante-evento.controller';
import { ParticipanteEventoService } from './participante-evento.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [ParticipanteEventoService, PrismaService],
    controllers: [ParticipanteEventoController],
})
export class ParticipanteEventoModule {}
