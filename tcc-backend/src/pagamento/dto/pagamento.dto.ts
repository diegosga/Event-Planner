import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, IsUrl, Length, Matches, Min, MinLength } from 'class-validator';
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

// Comprovante de Pix ou boleto: o cliente envia e o administrador aprova ou recusa.
export class ComprovantePagamentoDto {
    @IsUrl({ require_tld: false }, { message: 'Link do comprovante inválido.' })
    comprovanteUrl!: string;
}

// Recusa do comprovante ou da prorrogação: o motivo aparece para o cliente.
export class RecusaDto {
    @IsString({ message: 'Informe o motivo (de 3 a 500 letras).' })
    @Length(3, 500, { message: 'Informe o motivo (de 3 a 500 letras).' })
    motivo!: string;
}

// Edição da parcela pelo administrador. Depois da contratação, mudar o valor gera um aditivo (e o total do evento
// acompanha); descrição e vencimento mudam direto.
export class EditarParcelaDto {
    @IsOptional()
    @IsString()
    descricao?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Informe um valor com até duas casas decimais.' })
    @Min(0.01, { message: 'Informe um valor maior que zero.' })
    valor?: number;

    @IsOptional()
    @IsString()
    vencimento?: string;

    // Obrigatória quando o valor muda com o evento contratado: vai escrita no aditivo.
    @IsOptional()
    @IsString()
    @Length(3, 500, { message: 'A justificativa deve ter de 3 a 500 letras.' })
    justificativa?: string;
}

// Pedido de prorrogação do cliente: a data e o motivo vão para o aditivo, que a organização decide e o cliente assina.
export class PedidoProrrogacaoDto {
    @IsString({ message: 'Descreva o motivo da solicitação (de 3 a 500 letras).' })
    @Length(3, 500, { message: 'Descreva o motivo da solicitação (de 3 a 500 letras).' })
    motivo!: string;

    @IsString({ message: 'Informe a nova data de vencimento.' })
    novoVencimento!: string;
}
