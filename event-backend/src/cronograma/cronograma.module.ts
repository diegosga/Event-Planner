import { Module } from '@nestjs/common';
import { CronogramaController } from './cronograma.controller';
import { CronogramaService } from './cronograma.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
    providers: [CronogramaService, PrismaService],
    controllers: [CronogramaController],
})
export class CronogramaModule {}
