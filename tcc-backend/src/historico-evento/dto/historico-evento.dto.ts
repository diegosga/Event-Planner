import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { StatusEvento } from '@prisma/client';

export class CreateHistoricoEventoDto {
    @Type(() => Number)
    @IsInt()
    eventoId!: number;

    @Type(() => Number)
    @IsInt()
    usuarioId!: number;

    @IsOptional()
    @IsEnum(StatusEvento)
    statusAnterior?: StatusEvento;

    @IsEnum(StatusEvento)
    statusNovo!: StatusEvento;

    @IsOptional()
    @IsString()
    observacao?: string;
}
