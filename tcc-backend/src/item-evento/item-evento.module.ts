import { Module } from '@nestjs/common';
import { ItemEventoController } from './item-evento.controller';
import { ItemEventoService } from './item-evento.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [ItemEventoService, PrismaService],
    controllers: [ItemEventoController],
})
export class ItemEventoModule {}
