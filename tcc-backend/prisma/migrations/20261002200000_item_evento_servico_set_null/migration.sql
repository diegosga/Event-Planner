-- DropForeignKey
ALTER TABLE "itens_evento" DROP CONSTRAINT "itens_evento_servicoId_fkey";

-- AlterTable
ALTER TABLE "itens_evento" ALTER COLUMN "servicoId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "itens_evento" ADD CONSTRAINT "itens_evento_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

