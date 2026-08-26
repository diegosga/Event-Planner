import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsInt, IsOptional, IsString, IsUrl, Min } from 'class-validator';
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

    @Type(() => Date)
    @IsDate()
    vencimento!: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    dataPagamento?: Date;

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
}
