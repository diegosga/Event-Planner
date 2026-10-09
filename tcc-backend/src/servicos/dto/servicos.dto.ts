import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Min,
} from 'class-validator';

export class CreateServicoDto {
  @Type(() => Number)
    @IsInt()
    organizacaoId!: number;

  @IsString()
    @Length(2, 150)
    nome!: string;

  @IsOptional()
  @IsString()
  descricao?: string;

  @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    precoBase!: number;

  @IsString()
    @Length(2, 100)
    tipo!: string;

  @IsOptional()
  @IsBoolean()
  porPessoa!: boolean;

  @IsOptional()
  @IsBoolean()
  vaiEscolherQtd?: boolean;

  @IsOptional()
  @IsString()
  @Length(0, 30)
  unidade?: string;

  @IsOptional()
  @IsUrl()
  fotoUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  itemEstoqueId?: number;

  @IsOptional()
  @IsString()
  criadoEm?: string;

  @IsOptional()
  @IsString()
  atualizadoEm?: string;
}

