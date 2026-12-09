/*
  Warnings:

  - Added the required column `contato` to the `organizacoes` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "organizacoes" ADD COLUMN     "contato" TEXT NOT NULL;
