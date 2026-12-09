-- CreateTable
CREATE TABLE "alteracoes_item_aditivo" (
    "id" SERIAL NOT NULL,
    "aditivoId" INTEGER NOT NULL,
    "itemEventoId" INTEGER NOT NULL,
    "precoUnitarioNovo" DOUBLE PRECISION,
    "alteraOpcoes" BOOLEAN NOT NULL DEFAULT false,
    "opcoesNovas" JSONB[] DEFAULT ARRAY[]::JSONB[],

    CONSTRAINT "alteracoes_item_aditivo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "alteracoes_item_aditivo_itemEventoId_idx" ON "alteracoes_item_aditivo"("itemEventoId");

-- CreateIndex
CREATE UNIQUE INDEX "alteracoes_item_aditivo_aditivoId_itemEventoId_key" ON "alteracoes_item_aditivo"("aditivoId", "itemEventoId");

-- AddForeignKey
ALTER TABLE "alteracoes_item_aditivo" ADD CONSTRAINT "alteracoes_item_aditivo_aditivoId_fkey" FOREIGN KEY ("aditivoId") REFERENCES "aditivos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alteracoes_item_aditivo" ADD CONSTRAINT "alteracoes_item_aditivo_itemEventoId_fkey" FOREIGN KEY ("itemEventoId") REFERENCES "itens_evento"("id") ON DELETE CASCADE ON UPDATE CASCADE;
