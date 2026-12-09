-- AlterTable
ALTER TABLE "participantes_evento" DROP COLUMN "ativo",
ADD COLUMN     "Cargo" TEXT,
ADD COLUMN     "Nome" TEXT;

-- AlterTable
ALTER TABLE "usuario_organizacao" DROP COLUMN "status";

-- DropEnum
DROP TYPE "StatusVinculo";

