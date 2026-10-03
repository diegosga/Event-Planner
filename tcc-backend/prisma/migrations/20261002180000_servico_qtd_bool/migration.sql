-- Remove resquícios de relatórios (aplicados no banco por migrations que não existem mais localmente)
ALTER TABLE "documentos" DROP CONSTRAINT IF EXISTS "documentos_relatorioId_fkey";
DROP INDEX IF EXISTS "documentos_relatorioId_idx";
ALTER TABLE "documentos" DROP COLUMN IF EXISTS "editadoEm",
DROP COLUMN IF EXISTS "relatorioId";
ALTER TABLE "documentos" ALTER COLUMN "url" SET NOT NULL;
DROP TABLE IF EXISTS "relatorios";

-- Remove FORNECEDOR de Visibilidade
CREATE TYPE "Visibilidade_new" AS ENUM ('CLIENTE', 'EQUIPE', 'PRIVADO');
ALTER TABLE "documentos" ALTER COLUMN "visibilidade" TYPE "Visibilidade_new"[] USING ("visibilidade"::text::"Visibilidade_new"[]);
ALTER TYPE "Visibilidade" RENAME TO "Visibilidade_old";
ALTER TYPE "Visibilidade_new" RENAME TO "Visibilidade";
DROP TYPE "Visibilidade_old";

-- Serviço: indica se é necessário escolher a quantidade
ALTER TABLE "servicos" ADD COLUMN "qtdBool" BOOLEAN NOT NULL DEFAULT false;
