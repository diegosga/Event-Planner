import { IsNumber, IsOptional, IsString,  } from "class-validator";


export class OrganizacaoResponseDto {
  @IsNumber()  
  id!: number;
  @IsString()
  nome!: string;
  @IsString()
  documento!: string;
  @IsString()
  contato!: string;
  @IsString()
  @IsOptional()
  criadoEm?: string;
  @IsString()
  @IsOptional()
  atualizadoEm?: string;
}