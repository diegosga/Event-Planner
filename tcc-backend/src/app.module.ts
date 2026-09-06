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
import { ServicoInsumoModule } from './servico-insumo/servico-insumo.module';
import { ItemEventoModule } from './item-evento/item-evento.module';
import { ItemEventoInsumoModule } from './item-evento-insumo/item-evento-insumo.module';
import { CronogramaModule } from './cronograma/cronograma.module';
import { TarefaModule } from './tarefa/tarefa.module';
import { PagamentoModule } from './pagamento/pagamento.module';
import { DocumentoModule } from './documento/documento.module';
import { MensagemModule } from './mensagem/mensagem.module';
import { AuthModule } from './auth/auth.module';
import {ConfigModule} from '@nestjs/config'
import { CaslModule } from './casl/casl.module';
@Module({
  imports: [
    PrismaModule,
    EventosModule,
    ServModule,
    OrganizacaoModule,
    ParticipanteEventoModule,
    HistoricoEventoModule,
    ItemEstoqueModule,
    ServicoInsumoModule,
    ItemEventoModule,
    ItemEventoInsumoModule,
    CronogramaModule,
    TarefaModule,
    PagamentoModule,
    DocumentoModule,
    MensagemModule,
    AuthModule, ConfigModule.forRoot({isGlobal:true}), CaslModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
