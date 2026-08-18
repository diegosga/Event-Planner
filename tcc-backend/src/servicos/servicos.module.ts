import { Module } from '@nestjs/common';
import { ServService } from './servicos.service';
import { ServController } from './servicos.controller';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [ServService,PrismaService],
    controllers: [ServController], 
    })
export class ServModule {
    
}
