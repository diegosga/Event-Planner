import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { Visibilidade } from '@prisma/client';

export class CreateMensagemDto {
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
    texto!: string;

    @IsOptional()
    @IsEnum(Visibilidade)
    visibilidade?: Visibilidade;
}
