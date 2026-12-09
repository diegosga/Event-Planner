/*
  Warnings:

  - Added the required column `porPessoa` to the `servicos` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "servicos" ADD COLUMN     "porPessoa" BOOLEAN NOT NULL;
