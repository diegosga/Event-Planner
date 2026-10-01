-- Remove o papel ORGANIZADOR: as funções dele passam para ADMINISTRADOR.
-- Usuários que já eram ORGANIZADOR viram ADMINISTRADOR. O Postgres não
-- permite remover um valor de enum, então o tipo é recriado.
UPDATE "usuarios" SET "papel" = 'ADMINISTRADOR' WHERE "papel" = 'ORGANIZADOR';

ALTER TYPE "PapelUsuario" RENAME TO "PapelUsuario_old";
CREATE TYPE "PapelUsuario" AS ENUM ('CLIENTE', 'ADMINISTRADOR', 'FORNECEDOR', 'FUNCIONARIO');
ALTER TABLE "usuarios" ALTER COLUMN "papel" TYPE "PapelUsuario" USING ("papel"::text::"PapelUsuario");
DROP TYPE "PapelUsuario_old";
