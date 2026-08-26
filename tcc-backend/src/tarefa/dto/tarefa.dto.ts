import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { StatusTarefa } from '@prisma/client';

export class CreateTarefaDto {
    @Type(() => Number)
    @IsInt()
    cronogramaId!: number;

    @IsString()
    @Length(2, 150)
    nome!: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    responsavelId?: number;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    dataInicio?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    prazoFinal?: Date;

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
    @Type(() => Date)
    @IsDate()
    concluidaEm?: Date;
}
