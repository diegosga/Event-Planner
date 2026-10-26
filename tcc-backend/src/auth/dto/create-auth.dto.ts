import { PapelUsuario } from '@prisma/client';
import { IsString, IsOptional, IsBoolean, IsEmail, IsNumber } from 'class-validator';
export class UsuarioResponseDto {
  @IsNumber()
  id?: number;
  
  @IsString()
  nome!: string;

  @IsString()
  @IsOptional()
  senhaHash?: string;

  papel!: PapelUsuario;

  // Função da pessoa (ex.: Garçom); só exibição, não dá permissão.
  @IsString()
  @IsOptional()
  cargo?: string | null;
  
  @IsString()
  
  documento!: string;
  
  @IsOptional()
  contato?: string | null;

  @IsOptional()
  @IsBoolean()
  vaiReceberNovidades?: boolean;
  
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
  cadastradoEm: string;
}

export class LoginDTO {
  email!:string;
  senha!: string;
}