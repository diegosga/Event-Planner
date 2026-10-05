import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUrl, Matches, Min, MinLength } from 'class-validator';
import { StatusPagamento } from '@prisma/client';

export class CreatePagamentoDto {
    @Type(() => Number)
    @IsInt()
    eventoId!: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    numeroParcela!: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    totalParcelas!: number;

    @IsOptional()
    @IsString()
    descricao?: string;

    @Type(() => Number)
    @Min(0)
    valor!: number;

    @IsString()
    vencimento!: string;

    @IsOptional()
    @IsString()
    dataPagamento?: string;

    @IsOptional()
    @IsEnum(StatusPagamento)
    status?: StatusPagamento;

    @IsOptional()
    @IsString()
    metodo?: string;

    @IsOptional()
    @IsUrl()
    comprovanteUrl?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    registradoPorId?: number;

    @IsOptional()
    @IsBoolean()
    prorrogacaoSolicitada?: boolean;

    @IsOptional()
    @IsString()
    motivoProrrogacao?: string;
}

export class DadosCartaoDto {
    @Matches(/^\d{13,19}$/, { message: 'Número do cartão inválido.' })
    numero!: string;

    @IsString()
    @MinLength(3, { message: 'Informe o nome impresso no cartão.' })
    nome!: string;

    @Matches(/^(0[1-9]|1[0-2])\/\d{2}$/, { message: 'Validade deve estar no formato MM/AA.' })
    validade!: string;

    @Matches(/^\d{3,4}$/, { message: 'CVV inválido.' })
    cvv!: string;
}

export class CartaoParcelaDto extends DadosCartaoDto {
    @IsOptional()
    @IsBoolean()
    pagarAgora?: boolean;
}

export class PagarParcelaDto {
    @IsOptional()
    @IsBoolean()
    pagarAgora?: boolean;
}

export class MudarMetodoDto {
    @IsOptional()
    @IsString()
    metodo?: string;
}
