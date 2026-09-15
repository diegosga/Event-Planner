import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { StatusTarefa } from '@prisma/client';

export class CreateTarefaDto {
    @Type(() => Number)
    @IsInt()
    cronogramaId!: number;

    @IsString()
    @Length(2, 500)
    descricao!: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    responsavelId?: number;

    @IsOptional()
    @IsString()
    dataInicio?: string;

    @IsOptional()
    @IsString()
    prazoFinal?: string;

    @IsOptional()
    @IsEnum(StatusTarefa)
    status?: StatusTarefa;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    prioridade?: number;

    @IsOptional()
    @IsString()
    observacao?: string;

    @IsOptional()
    @IsString()
    evidenciaUrl?: string;

    @IsOptional()
    @IsString()
    concluidaEm?: string;
}
