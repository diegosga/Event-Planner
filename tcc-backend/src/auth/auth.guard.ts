import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Observable } from 'rxjs';
import { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { PapelUsuario } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly JwtService: JwtService, private PrismaService: PrismaService){}
  canActivate(
    context: ExecutionContext,//qualquer requisição no controller
  ): boolean | Promise<boolean> | Observable<boolean> {
    const request : Request = context.switchToHttp().getRequest();
    const token = request.headers?.['authorization'];
    if(!token)throw new UnauthorizedException("Token não enviado");
    try{
      const payload = this.JwtService.verify<{
      name:string,
      email:string,
      orgId?:number,
      role:PapelUsuario,
      sub:number
      }>
        (token, {algorithms:['HS256']});
      const user = this.PrismaService.usuario.findUnique({
        where:{id:payload.sub},
      });
      if(!user)throw new UnauthorizedException("Usuario não encontrado");
      request.user= user;
    }catch(e){
      console.error(e);
      throw new UnauthorizedException("Token invalido", {cause:e})
    }
    return true;
  }
}
