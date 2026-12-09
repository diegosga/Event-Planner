import { Type } from 'class-transformer';
import { IsArray, IsInt, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
import { OpcaoServico, SolicitacaoOpcao } from 'src/common/opcoes';

export class CreateItemEventoDto {
    @Type(() => Number)
    @IsInt()
    eventoId!: number;

    @Type(() => Number)
    @IsInt()
    servicoId!: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    fornecedorId?: number;

    @IsOptional()
    @IsString()
    @Length(2, 255)
    nome?: string;

    @IsString()
    @Length(2, 255)
    descricao!: string;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 3 })
    @Min(0)
    quantidade!: number;

    @IsOptional()
    @IsString()
    unidade?: string;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    precoUnitario!: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    desconto?: number;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    total!: number;

    @IsOptional()
    @IsArray()
    opcoes?: (string | OpcaoServico)[];

    @IsOptional()
    @IsArray()
    solicitacoesOpcao?: { nome?: unknown; descricao?: unknown }[];

    opcoesSolicitadas?: SolicitacaoOpcao[];
}
