-- AlterTable
ALTER TABLE "tarefas" ADD COLUMN     "responsaveisExcluidos" TEXT[] DEFAULT ARRAY[]::TEXT[];

