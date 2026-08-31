import { SetMetadata } from "@nestjs/common";
import { PapelUsuario } from "@prisma/client";

export const RequiredRoles= (...roles: PapelUsuario[])=> SetMetadata("roles",roles);