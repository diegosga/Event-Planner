import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUrl } from 'class-validator';
import { Visibilidade } from '@prisma/client';

export class CreateDocumentoDto {
    @Type(() => Number)
    @IsInt()
    eventoId!: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    tarefaId?: number;

    @Type(() => Number)
    @IsInt()
    enviadoPorId!: number;

    @IsString()
    nomeArquivo!: string;

    @IsOptional()
    @IsString()
    tipo?: string;

    @IsUrl()
    url!: string;

    @IsEnum(Visibilidade)
    visibilidade!: Visibilidade;
}
