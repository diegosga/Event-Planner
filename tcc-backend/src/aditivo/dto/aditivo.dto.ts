import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUrl, MinLength, Min } from 'class-validator';

export class DocumentoAditivoDto {
    // HTML do aditivo gerado no navegador; o backend sobe para o Storage e guarda o link.
    @IsString()
    @MinLength(20)
    html!: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    parcelas?: number;
}

export class AssinaturaAditivoDto {
    @IsUrl()
    assinadoUrl!: string;
}
