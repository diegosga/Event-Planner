import { Module } from '@nestjs/common';
import { ItemEstoqueController } from './item-estoque.controller';
import { ItemEstoqueService } from './item-estoque.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [ItemEstoqueService, PrismaService],
    controllers: [ItemEstoqueController],
})
export class ItemEstoqueModule {}
