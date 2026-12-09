-- AlterTable
ALTER TABLE "itens_evento" ADD COLUMN     "opcoesSolicitadas" JSONB[] DEFAULT ARRAY[]::JSONB[];
