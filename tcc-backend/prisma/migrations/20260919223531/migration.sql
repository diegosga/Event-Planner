/*
  Warnings:

  - Made the column `observacao` on table `eventos` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "eventos" ALTER COLUMN "observacao" SET NOT NULL;
