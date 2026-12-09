-- AlterTable
ALTER TABLE "itens_evento" ADD COLUMN     "opcoes" JSONB[] DEFAULT ARRAY[]::JSONB[];

-- AlterTable
ALTER TABLE "servicos" ADD COLUMN     "opcoes" JSONB[] DEFAULT ARRAY[]::JSONB[];
