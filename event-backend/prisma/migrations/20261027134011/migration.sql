/*
  Warnings:

  - You are about to drop the column `itensEstoqueIds` on the `servicos` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "servicos" DROP COLUMN "itensEstoqueIds";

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
