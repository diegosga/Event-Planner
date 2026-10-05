 import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, UseGuards } from '@nestjs/common';

import { Observable } from 'rxjs';

import { Request } from 'express';

import { JwtService } from '@nestjs/jwt';

import { PapelUsuario } from '@prisma/client';

import { PrismaService } from 'src/prisma/prisma.service';

import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

import { ehPapelSimbolico } from './papeis';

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
    if(!token)throw new UnauthorizedException("Token não enviado");
      try{
      
        const payload = this.JwtService.verify<{
        orgId:number,
        cargo:PapelUsuario,
        sub:number
        }>
      (token, {algorithms:['HS256'], secret: process.env.JWT_SECRET});

      const user = await this.PrismaService.usuario.findUnique({
      where:{id:payload.sub
      },
      include:{vinculos:true},
      });
      if(!user)throw new UnauthorizedException("Usuario não encontrado");
      // Barra tokens antigos de quem passou a ter um cargo simbólico.
      if(ehPapelSimbolico(user.papel))throw new UnauthorizedException("Este cargo não tem acesso ao sistema");
        request.user= user;
        this.abilityService.createForUser(user);
    }catch(e){
      console.error(e);
      throw new UnauthorizedException("Token invalido", {cause:e})
    }

    return true;

}

} 