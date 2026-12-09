-- AlterEnum
ALTER TYPE "StatusEvento" ADD VALUE 'AGUARDANDO_ADITIVO';

-- AlterTable
ALTER TABLE "itens_evento" ADD COLUMN     "aditivoId" INTEGER;

-- CreateTable
CREATE TABLE "aditivos" (
    "id" SERIAL NOT NULL,
    "eventoId" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "statusAnterior" "StatusEvento" NOT NULL,
    "url" TEXT,
    "assinadoUrl" TEXT,
    "assinadoEm" TEXT,
    "confirmadoEm" TEXT,
    "criadoEm" TEXT NOT NULL,

    CONSTRAINT "aditivos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "aditivos_eventoId_numero_key" ON "aditivos"("eventoId", "numero");

-- CreateIndex
CREATE INDEX "itens_evento_aditivoId_idx" ON "itens_evento"("aditivoId");

-- AddForeignKey
ALTER TABLE "itens_evento" ADD CONSTRAINT "itens_evento_aditivoId_fkey" FOREIGN KEY ("aditivoId") REFERENCES "aditivos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aditivos" ADD CONSTRAINT "aditivos_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
