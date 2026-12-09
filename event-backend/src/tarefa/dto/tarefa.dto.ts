import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { StatusTarefa } from '@prisma/client';

export class CreateTarefaDto {
    @Type(() => Number)
    @IsInt()
    cronogramaId!: number;

    @IsString()
    @Length(2, 500)
    descricao!: string;

    @IsOptional()
    @IsArray()
    @Type(() => Number)
    @IsInt({ each: true })
    responsavelIds?: number[];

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
