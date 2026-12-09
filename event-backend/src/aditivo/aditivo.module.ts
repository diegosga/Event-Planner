import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { AditivoController } from './aditivo.controller';
import { AditivoService } from './aditivo.service';

@Module({
    providers: [AditivoService, PrismaService],
    controllers: [AditivoController],
})
export class AditivoModule {}
