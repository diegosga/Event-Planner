import { PapelUsuario } from '@prisma/client';
import { StatusVinculo } from '@prisma/client';
import { IsString, IsOptional, IsBoolean, IsEmail, IsNumber } from 'class-validator';
export class UsuarioResponseDto {
  @IsNumber()
  id?: number;
  
  @IsString()
  nome!: string;

  @IsString()
  senhaHash!: string;

  papel!: PapelUsuario;
  
  @IsString()
  @IsOptional()
  documento?: string | null;
  
  @IsOptional()
  contato?: string | null;
  
  @IsString()
  @IsEmail()
  email!:string;

  @IsBoolean()
  ativo?: boolean;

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