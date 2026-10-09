-- CreateTable
CREATE TABLE "_ResponsaveisDaTarefa" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_ResponsaveisDaTarefa_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ResponsaveisDaTarefa_B_index" ON "_ResponsaveisDaTarefa"("B");

-- AddForeignKey
ALTER TABLE "_ResponsaveisDaTarefa" ADD CONSTRAINT "_ResponsaveisDaTarefa_A_fkey" FOREIGN KEY ("A") REFERENCES "tarefas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ResponsaveisDaTarefa" ADD CONSTRAINT "_ResponsaveisDaTarefa_B_fkey" FOREIGN KEY ("B") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserva os responsáveis atuais na nova relação N:N
INSERT INTO "_ResponsaveisDaTarefa" ("A", "B")
SELECT "id", "responsavelId" FROM "tarefas" WHERE "responsavelId" IS NOT NULL;

-- DropForeignKey
ALTER TABLE "tarefas" DROP CONSTRAINT "tarefas_responsavelId_fkey";

-- DropIndex
DROP INDEX "tarefas_responsavelId_idx";

-- AlterTable
ALTER TABLE "tarefas" DROP COLUMN "responsavelId";
