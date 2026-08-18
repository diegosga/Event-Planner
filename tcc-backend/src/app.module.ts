import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma/prisma.service';
import { PrismaModule } from './prisma/prisma.module';
import { EventosService } from './eventos/eventos.service';
import { EventosController } from './eventos/eventos.controller';
import { ServModule } from './servicos/servicos.module';
import { EventosModule } from './eventos/eventos.module';
import { ProdutosService } from './produtos/produtos.service';
import { ProdutosController } from './produtos/produtos.controller';
import { ProdutosModule } from './produtos/produtos.module';

@Module({
 

  providers: [AppService],
 

  imports: [ServModule, EventosModule, ProdutosModule],
 

  controllers: [AppController]
})
export class AppModule {}
