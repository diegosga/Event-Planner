/*
  Warnings:

  - Added the required column `forma_pagamento` to the `eventos` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "eventos" ADD COLUMN     "forma_pagamento" TEXT NOT NULL,
ADD COLUMN     "parcelas" INTEGER;
