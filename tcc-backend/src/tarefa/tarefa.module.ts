import { Module } from '@nestjs/common';
import { TarefaController } from './tarefa.controller';
import { TarefaService } from './tarefa.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ParticipanteEventoService } from 'src/participante-evento/participante-evento.service';

@Module({
    providers: [TarefaService, PrismaService,ParticipanteEventoService],
    controllers: [TarefaController],
})
export class TarefaModule {}
