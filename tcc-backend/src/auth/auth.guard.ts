 import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, UseGuards } from '@nestjs/common';

import { Observable } from 'rxjs';

import { Request } from 'express';

import { JwtService } from '@nestjs/jwt';

import { PapelUsuario } from '@prisma/client';

import { PrismaService } from 'src/prisma/prisma.service';

import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

@Injectable()
@UseGuards(AuthGuard)
export class AuthGuard implements CanActivate {
  constructor(private readonly JwtService: JwtService,
  private PrismaService: PrismaService,
  private abilityService: CaslAbilityService){}
  
  async canActivate(
  context: ExecutionContext,//qualquer requisição no controller
  ):
  Promise<boolean>{

    const request : Request = context.switchToHttp().getRequest();
    const token = request.headers?.['authorization'];
    console.log('--- TOKEN RECEBIDO NO BACKEND ---');
    console.log('Header bruto:', token);
    if(!token)throw new UnauthorizedException("Token não enviado");
      try{
      
        const payload = this.JwtService.verify<{
        orgId:number,
        role:PapelUsuario,
        sub:number
        }>
      (token, {algorithms:['HS256'], secret: process.env.JWT_SECRET});

      const user = await this.PrismaService.usuario.findUnique({
      where:{id:payload.sub
      },
      include:{vinculos:true},
      });
      if(!user)throw new UnauthorizedException("Usuario não encontrado");
        request.user= user;
        this.abilityService.createForUser(user);
    }catch(e){
      console.error(e);
      throw new UnauthorizedException("Token invalido", {cause:e})
    }

    return true;

}

} 