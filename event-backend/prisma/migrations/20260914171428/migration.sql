/*
  Warnings:

  - You are about to drop the column `nome` on the `tarefas` table. All the data in the column will be lost.
  - You are about to drop the `mensagens` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `descricao` to the `tarefas` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "mensagens" DROP CONSTRAINT "mensagens_enviadoPorId_fkey";

-- DropForeignKey
ALTER TABLE "mensagens" DROP CONSTRAINT "mensagens_eventoId_fkey";

-- DropForeignKey
ALTER TABLE "mensagens" DROP CONSTRAINT "mensagens_tarefaId_fkey";

-- AlterTable
ALTER TABLE "pagamentos" ALTER COLUMN "numeroParcela" DROP NOT NULL,
ALTER COLUMN "totalParcelas" DROP NOT NULL,
ALTER COLUMN "vencimento" DROP NOT NULL;

-- AlterTable
ALTER TABLE "tarefas" DROP COLUMN "nome",
ADD COLUMN     "descricao" TEXT NOT NULL;

-- DropTable
DROP TABLE "mensagens";
