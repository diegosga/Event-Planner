import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PapelUsuario } from '@prisma/client';
import { Observable } from 'rxjs';
import { Request } from 'express';
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector){}//pega uma estrutura e extraia seus decorators

  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {

    const requiredRoles= this.reflector.get<PapelUsuario[]>(
      "roles",
      context.getHandler()// pega a variavel roles que do handler, que é o metodo executado do controller
    )

    if(!requiredRoles)return true;
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    return requiredRoles.includes(user!.role);
  }
}
