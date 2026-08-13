/*
  Warnings:

  - The `foto` column on the `prod_e_serv` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "prod_e_serv" DROP COLUMN "foto",
ADD COLUMN     "foto" TEXT[];
