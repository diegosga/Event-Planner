/*
  Warnings:

  - You are about to drop the column `desconto` on the `itens_evento` table. All the data in the column will be lost.
  - Made the column `documento` on table `usuarios` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "itens_evento" DROP COLUMN "desconto";

-- AlterTable
ALTER TABLE "usuarios" ALTER COLUMN "documento" SET NOT NULL;
