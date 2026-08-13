import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma/prisma.service';
import { PrismaModule } from './prisma/prisma.module';
import { ProdEServService } from './prod_e_serv/prod_e_serv.service';
import { ProdEServController } from './prod_e_serv/prod_e_serv.controller';
import { EventosService } from './eventos/eventos.service';
import { EventosController } from './eventos/eventos.controller';
import { ProdEServModule } from './prod_e_serv/prod_e_serv.module';
import { EventosModule } from './eventos/eventos.module';

@Module({
 

  providers: [AppService],
 

  imports: [ProdEServModule, EventosModule],
 

  controllers: [AppController]
})
export class AppModule {}
