import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Min,
} from 'class-validator';
import { StatusEvento } from '@prisma/client';

export class CreateEventoDto {
  @Type(() => Number)
  @IsInt()
  clienteId!: number;

  @IsString()
  @Length(2, 150)
  nome!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantidadeConvidados!: number;

  @IsString()
  local!: string;

  @Type(() => Date)
  @IsDate()
  dataEvento!: Date;

  @Type(() => Date)
  @IsDate()
  horarioInicio!: Date;

  @Type(() => Date)
  @IsDate()
  horarioTermino!: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  horarioMontagem?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  horarioDesmontagem?: Date;

  @IsOptional()
  @IsString()
  necessidadeAcessibilidade?: string;

  @IsOptional()
  @IsEnum(StatusEvento)
  status?: StatusEvento;

  @IsOptional()
  @IsString()
  observacao?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  valorProposta?: number;

  @IsOptional()
  @IsString()
  propostaObservacao?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  propostaEnviadaEm?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  propostaAprovadaEm?: Date;

  @IsOptional()
  @IsUrl()
  contratoUrl?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  contratoAceitoEm?: Date;
}
