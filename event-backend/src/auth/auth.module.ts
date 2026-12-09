import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { ConfigService } from '@nestjs/config';
import {JwtModule} from '@nestjs/jwt'
import { PrismaService } from 'src/prisma/prisma.service';
import { CaslModule } from 'src/casl/casl.module';
@Module({
  controllers: [AuthController ],
  imports:[ JwtModule.registerAsync({
    global:true,
    inject: [ConfigService],
    useFactory: (config: ConfigService)=>({
      secret: config.getOrThrow('JWT_SECRET'),
      signOptions: {expiresIn:"1h", algorithm:'HS256'}
    }),
  }),
  CaslModule  
],
  providers: [PrismaService,AuthService],
})
export class AuthModule {}
