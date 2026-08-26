import { Module } from '@nestjs/common';
import { OrganizacaoController } from './organizacao.controller';
import { OrganizacaoService } from './organizacao.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [OrganizacaoService, PrismaService],
    controllers: [OrganizacaoController],
})
export class OrganizacaoModule {}
