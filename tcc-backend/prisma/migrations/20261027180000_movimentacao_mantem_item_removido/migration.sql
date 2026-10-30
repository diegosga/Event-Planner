-- As movimentações deixam de ser apagadas junto com o item: a remoção do item passa a contar no histórico.

-- DropForeignKey
ALTER TABLE "movimentacoes_estoque" DROP CONSTRAINT "movimentacoes_estoque_itemEstoqueId_fkey";

-- AlterTable
ALTER TABLE "movimentacoes_estoque" ADD COLUMN     "nomeItem" TEXT,
ADD COLUMN     "unidadeItem" TEXT,
ALTER COLUMN "itemEstoqueId" DROP NOT NULL;

-- Preenche nome e unidade das movimentações já existentes a partir do item.
UPDATE "movimentacoes_estoque" m
SET "nomeItem" = i."nome", "unidadeItem" = i."unidade"
FROM "itens_estoque" i
WHERE m."itemEstoqueId" = i."id";

ALTER TABLE "movimentacoes_estoque" ALTER COLUMN "nomeItem" SET NOT NULL,
ALTER COLUMN "unidadeItem" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_itemEstoqueId_fkey" FOREIGN KEY ("itemEstoqueId") REFERENCES "itens_estoque"("id") ON DELETE SET NULL ON UPDATE CASCADE;
