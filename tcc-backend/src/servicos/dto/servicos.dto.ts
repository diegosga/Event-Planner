// id Int @id @default(autoincrement())
//   foto String[]
//   nome String
//   preco Float
//   origem String //se é de terceiros ou não
//   quantidade Int?
import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Min,
  MinLength,
} from 'class-validator';
import {
  PapelUsuario,
  StatusVinculo,
  StatusEvento,
  TipoServico,
  StatusTarefa,
  StatusPagamento,
  Visibilidade,
} from '@prisma/client';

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

  @IsEnum(TipoServico)
    tipo!: TipoServico;

  @IsOptional()
  @IsBoolean()
  disponivel?: boolean;

  @IsOptional()
  @IsUrl()
  fotoUrl?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  criadoEm?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  atualizadoEm?: Date;
}

