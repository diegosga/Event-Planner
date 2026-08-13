/*
  Warnings:

  - The `servico` column on the `eventos` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `decoracao` column on the `eventos` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `bebida` column on the `eventos` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "eventos" DROP COLUMN "servico",
ADD COLUMN     "servico" TEXT[],
DROP COLUMN "decoracao",
ADD COLUMN     "decoracao" TEXT[],
DROP COLUMN "bebida",
ADD COLUMN     "bebida" TEXT[];
