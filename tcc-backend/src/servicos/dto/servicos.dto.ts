// id Int @id @default(autoincrement())
//   foto String[]
//   nome String
//   preco Float
//   origem String //se é de terceiros ou não
//   quantidade Int?
import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Min,
} from 'class-validator';

export class CreateServicoDto {
  @Type(() => Number)
    @IsInt()
    organizacaoId!: number;

  @IsString()
    @Length(2, 150)
    nome!: string;

  @IsOptional()
  @IsString()
  descricao?: string;

  @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    precoBase!: number;

  @IsString()
    @Length(2, 100)
    tipo!: string;

  @IsOptional()
  @IsBoolean()
  disponivel?: boolean;

  @IsOptional()
  @IsBoolean()
  porPessoa!: boolean;

  @IsOptional()
  @IsUrl()
  fotoUrl?: string;

  // Quando o serviço nasce de um item do estoque (tela "Cadastrar itens do
  // estoque como serviço"), esse campo conecta o Servico ao ItemEstoque de
  // origem — é o que permite ao backend depois checar se o serviço está
  // vinculado ao estoque.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  itemEstoqueId?: number;

  @IsOptional()
  @IsString()
  criadoEm?: string;

  @IsOptional()
  @IsString()
  atualizadoEm?: string;
}

