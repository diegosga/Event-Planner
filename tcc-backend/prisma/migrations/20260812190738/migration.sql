/*
  Warnings:

  - Added the required column `preco` to the `prod_e_serv` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "prod_e_serv" ADD COLUMN     "preco" DOUBLE PRECISION NOT NULL;
