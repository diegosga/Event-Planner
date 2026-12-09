-- Volta o papel ORGANIZADOR, agora como cargo simbólico (junto com
-- FUNCIONARIO): esses usuários não entram no sistema, então não precisam
-- de senha.
ALTER TYPE "PapelUsuario" ADD VALUE 'ORGANIZADOR' BEFORE 'FUNCIONARIO';
ALTER TABLE "usuarios" ALTER COLUMN "senhaHash" DROP NOT NULL;
