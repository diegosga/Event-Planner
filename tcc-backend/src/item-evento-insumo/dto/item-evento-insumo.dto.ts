import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsString, Min } from 'class-validator';

export class CreateItemEventoInsumoDto {
    @Type(() => Number)
    @IsInt()
    itemEventoId!: number;

    @Type(() => Number)
    @IsInt()
    itemEstoqueId!: number;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 3 })
    @Min(0)
    quantidadePlanejada!: number;

    @IsString()
    unidade!: string;
}
