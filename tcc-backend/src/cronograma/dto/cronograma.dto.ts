import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

export class CreateCronogramaDto {
    @Type(() => Number)
    @IsInt()
    eventoId!: number;

    @IsOptional()
    @IsString()
    observacao?: string;
}
