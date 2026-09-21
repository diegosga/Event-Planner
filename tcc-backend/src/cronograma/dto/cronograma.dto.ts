import { Type } from 'class-transformer';
import { IsInt } from 'class-validator';

export class CreateCronogramaDto {
    @Type(() => Number)
    @IsInt()
    eventoId!: number;
}
