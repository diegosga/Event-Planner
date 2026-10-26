import * as dotenv from 'dotenv';
dotenv.config();
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  
  constructor(){
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  // Os cartões salvos do evento e do administrador (criptografados) só são lidos onde for pedido explicitamente
  super({ adapter, omit: { evento: { cartaoSalvo: true }, usuario: { cartaoSalvo: true } } });
  }
  async onModuleInit() {
    await this.$connect();
  }
}