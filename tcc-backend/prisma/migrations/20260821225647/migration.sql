/*
  Warnings:

  - The `foto` column on the `prod` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "prod" DROP COLUMN "foto",
ADD COLUMN     "foto" TEXT[];
