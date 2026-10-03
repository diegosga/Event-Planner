import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUrl, Min } from 'class-validator';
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
