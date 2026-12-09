import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, IsUrl, Length, Min } from 'class-validator';

export class CreateItemEstoqueDto {
    @Type(() => Number)
    @IsInt()
    organizacaoId!: number;

    @IsString()
    @Length(2, 150)
    nome!: string;

    @IsString()
    @Length(2, 100)
    categoria!: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 3 })
    @Min(0)
    quantidadeTotal?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 3 })
    @Min(0)
    quantidadeDisponivel?: number;

    @IsString()
    unidade!: string;

    @IsOptional()
    @IsUrl()
    fotoUrl?: string;
}

export class MovimentarItemEstoqueDto {
    @IsIn(['ENTRADA', 'SAIDA'])
    tipo!: 'ENTRADA' | 'SAIDA';

    @Type(() => Number)
    @IsInt()
    @Min(1)
    quantidade!: number;
}
