import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { EventosModule } from './eventos/eventos.module';
import { ServModule } from './servicos/servicos.module';
import { OrganizacaoModule } from './organizacao/organizacao.module';
import { ParticipanteEventoModule } from './participante-evento/participante-evento.module';
import { HistoricoEventoModule } from './historico-evento/historico-evento.module';
import { ItemEstoqueModule } from './item-estoque/item-estoque.module';
import { ItemEventoModule } from './item-evento/item-evento.module';
import { CronogramaModule } from './cronograma/cronograma.module';
import { TarefaModule } from './tarefa/tarefa.module';
import { PagamentoModule } from './pagamento/pagamento.module';
import { DocumentoModule } from './documento/documento.module';
import { AuthModule } from './auth/auth.module';
import {ConfigModule} from '@nestjs/config'
import { CaslModule } from './casl/casl.module';
import { WhatsappModule } from './whatsapp/whatsapp.module';
import { AditivoModule } from './aditivo/aditivo.module';
@Module({
  imports: [
    PrismaModule,
    EventosModule,
    ServModule,
    OrganizacaoModule,
    ParticipanteEventoModule,
    HistoricoEventoModule,
    ItemEstoqueModule,
    ItemEventoModule,
    CronogramaModule,
    TarefaModule,
    PagamentoModule,
    DocumentoModule,
    AuthModule, ConfigModule.forRoot({isGlobal:true}), CaslModule, WhatsappModule, AditivoModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
