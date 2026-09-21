import { Type } from 'class-transformer';
import {
  IsBoolean,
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

  @IsString()
  dataEvento!: string;

  @IsString()
  horarioInicio!: string;

  @IsString()
  horarioTermino!: string;

  @IsOptional()
  @IsString()
  horarioMontagem?: string;

  @IsOptional()
  @IsString()
  horarioDesmontagem?: string;

  @IsOptional()
  @IsString()
  necessidadeAcessibilidade?: string;

  
  @IsEnum(StatusEvento)
  status!: StatusEvento;

  @IsOptional()
  @IsString()
  detalhes?: string;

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
  @IsString()
  propostaEnviadaEm?: string;

  @IsOptional()
  @IsString()
  propostaAprovadaEm?: string;

  @IsOptional()
  @IsUrl()
  contratoUrl?: string;

  @IsOptional()
  @IsUrl()
  contratoAssinadoUrl?: string;

  @IsOptional()
  @IsString()
  contratoAceitoEm?: string;
}
