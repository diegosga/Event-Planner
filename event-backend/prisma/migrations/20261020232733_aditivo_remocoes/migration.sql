-- AlterTable
ALTER TABLE "itens_evento" ADD COLUMN     "removidoNoAditivoId" INTEGER;

-- CreateIndex
CREATE INDEX "itens_evento_removidoNoAditivoId_idx" ON "itens_evento"("removidoNoAditivoId");

-- AddForeignKey
ALTER TABLE "itens_evento" ADD CONSTRAINT "itens_evento_removidoNoAditivoId_fkey" FOREIGN KEY ("removidoNoAditivoId") REFERENCES "aditivos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
