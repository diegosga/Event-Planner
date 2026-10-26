import { Module } from '@nestjs/common';
import { ItemEventoController } from './item-evento.controller';
import { ItemEventoService } from './item-evento.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { WhatsappModule } from 'src/whatsapp/whatsapp.module';

@Module({
    imports: [WhatsappModule],
    providers: [ItemEventoService, PrismaService],
    controllers: [ItemEventoController],
})
export class ItemEventoModule {}
