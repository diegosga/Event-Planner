import { Module } from '@nestjs/common';
import { PagamentoController } from './pagamento.controller';
import { PagamentoService } from './pagamento.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { DocumentoModule } from 'src/documento/documento.module';

@Module({
    imports: [DocumentoModule],
    providers: [PagamentoService, PrismaService],
    controllers: [PagamentoController],
})
export class PagamentoModule {}
