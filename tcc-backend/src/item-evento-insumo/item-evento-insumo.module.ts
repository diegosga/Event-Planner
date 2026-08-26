import { Module } from '@nestjs/common';
import { ItemEventoInsumoController } from './item-evento-insumo.controller';
import { ItemEventoInsumoService } from './item-evento-insumo.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [ItemEventoInsumoService, PrismaService],
    controllers: [ItemEventoInsumoController],
})
export class ItemEventoInsumoModule {}
