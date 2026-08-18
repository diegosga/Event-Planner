/*
  Warnings:

  - Added the required column `decoracaoBool` to the `prod` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "prod" ADD COLUMN     "decoracaoBool" BOOLEAN NOT NULL;
