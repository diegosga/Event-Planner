import { Module } from '@nestjs/common';
import { TarefaController } from './tarefa.controller';
import { TarefaService } from './tarefa.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [TarefaService, PrismaService],
    controllers: [TarefaController],
})
export class TarefaModule {}
