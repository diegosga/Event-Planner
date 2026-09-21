import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional } from 'class-validator';

export class CreateParticipanteEventoDto {

    @Type(() => Number)
    @IsInt()
    eventoId!: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    usuarioId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    organizacaoId?: number;

    @IsOptional()
    @IsBoolean()
    ativo?: boolean;
}
