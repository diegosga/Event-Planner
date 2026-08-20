/*
  Warnings:

  - Added the required column `por_pessoa` to the `servicos` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "servicos" ADD COLUMN     "por_pessoa" BOOLEAN NOT NULL;
