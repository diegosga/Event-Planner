import { PapelUsuario } from '@prisma/client';
import { StatusVinculo } from '@prisma/client';
import { IsString, IsOptional, IsBoolean, IsEmail, IsNumber } from 'class-validator';
export class UsuarioResponseDto {
  @IsNumber()
  id?: number;
  
  @IsString()
  nome!: string;

  // Opcional só para cargos simbólicos (FUNCIONARIO), que não fazem login.
  @IsString()
  @IsOptional()
  senhaHash?: string;

  papel!: PapelUsuario;
  
  @IsString()
  
  documento!: string;
  
  @IsOptional()
  contato?: string | null;
  
  @IsString()
  @IsEmail()
  email!:string;


  @IsString()
  @IsOptional()
  criadoEm?: string;
  @IsString()
  @IsOptional()
  atualizadoEm?: string;
}

export type UsuarioOrganizacaoResponseDto = {
  id?: number;
  usuarioId: number;
  organizacaoId: number;
  status: StatusVinculo;
  cadastradoEm: string;
}

export class LoginDTO {
  email!:string;
  senha!: string;
}