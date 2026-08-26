import { Module } from '@nestjs/common';
import { MensagemController } from './mensagem.controller';
import { MensagemService } from './mensagem.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [MensagemService, PrismaService],
    controllers: [MensagemController],
})
export class MensagemModule {}
