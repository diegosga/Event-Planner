/*
  Warnings:

  - The values [SOLICITACAO_ENVIADA,EM_ANALISE] on the enum `StatusEvento` will be removed. These fases foram unificadas: nenhum evento existente usava esses valores.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "StatusEvento_new" AS ENUM ('RASCUNHO', 'AGUARDANDO_APROVACAO', 'CONTRATADO', 'EM_PLANEJAMENTO', 'EM_EXECUCAO', 'ENCERRADO', 'CANCELADO');
ALTER TABLE "eventos" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "eventos" ALTER COLUMN "status" TYPE "StatusEvento_new" USING ("status"::text::"StatusEvento_new");
ALTER TABLE "historico_evento" ALTER COLUMN "statusAnterior" TYPE "StatusEvento_new" USING ("statusAnterior"::text::"StatusEvento_new");
ALTER TABLE "historico_evento" ALTER COLUMN "statusNovo" TYPE "StatusEvento_new" USING ("statusNovo"::text::"StatusEvento_new");
ALTER TYPE "StatusEvento" RENAME TO "StatusEvento_old";
ALTER TYPE "StatusEvento_new" RENAME TO "StatusEvento";
DROP TYPE "StatusEvento_old";
ALTER TABLE "eventos" ALTER COLUMN "status" SET DEFAULT 'RASCUNHO';
COMMIT;
