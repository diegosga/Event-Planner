import { Module } from '@nestjs/common';
import { ProdEServService } from './prod_e_serv.service';
import { ProdEServController } from './prod_e_serv.controller';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [ProdEServService,PrismaService],
    controllers: [ProdEServController], 
    })
export class ProdEServModule {
    
}
