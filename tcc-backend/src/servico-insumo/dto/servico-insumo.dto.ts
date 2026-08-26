import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsString, Length, Min } from 'class-validator';

export class CreateServicoInsumoDto {
    @Type(() => Number)
    @IsInt()
    servicoId!: number;

    @Type(() => Number)
    @IsInt()
    itemEstoqueId!: number;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 3 })
    @Min(0)
    quantidadeNecessaria!: number;

    @IsString()
    unidade!: string;
}
