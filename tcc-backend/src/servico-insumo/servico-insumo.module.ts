import { Module } from '@nestjs/common';
import { ServicoInsumoController } from './servico-insumo.controller';
import { ServicoInsumoService } from './servico-insumo.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [ServicoInsumoService, PrismaService],
    controllers: [ServicoInsumoController],
})
export class ServicoInsumoModule {}
