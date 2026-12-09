/*
  Warnings:

  - You are about to drop the `item_evento_insumos` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `servico_insumos` table. If the table is not empty, all the data it contains will be lost.
  - Changed the type of `tipo` on the `servicos` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- DropForeignKey
ALTER TABLE "item_evento_insumos" DROP CONSTRAINT "item_evento_insumos_itemEstoqueId_fkey";

-- DropForeignKey
ALTER TABLE "item_evento_insumos" DROP CONSTRAINT "item_evento_insumos_itemEventoId_fkey";

-- DropForeignKey
ALTER TABLE "servico_insumos" DROP CONSTRAINT "servico_insumos_itemEstoqueId_fkey";

-- DropForeignKey
ALTER TABLE "servico_insumos" DROP CONSTRAINT "servico_insumos_servicoId_fkey";

-- AlterTable
ALTER TABLE "servicos" DROP COLUMN "tipo",
ADD COLUMN     "tipo" TEXT NOT NULL;

-- DropTable
DROP TABLE "item_evento_insumos";

-- DropTable
DROP TABLE "servico_insumos";

-- DropEnum
DROP TYPE "TipoServico";

-- CreateTable
CREATE TABLE "_ItemEstoqueToServico" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_ItemEstoqueToServico_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ItemEstoqueToServico_B_index" ON "_ItemEstoqueToServico"("B");

-- AddForeignKey
ALTER TABLE "_ItemEstoqueToServico" ADD CONSTRAINT "_ItemEstoqueToServico_A_fkey" FOREIGN KEY ("A") REFERENCES "itens_estoque"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ItemEstoqueToServico" ADD CONSTRAINT "_ItemEstoqueToServico_B_fkey" FOREIGN KEY ("B") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
