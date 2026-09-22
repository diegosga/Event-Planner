-- Renomeia o papel TECNICO para FUNCIONARIO, preservando os usuários já
-- cadastrados com esse papel (RENAME VALUE atualiza o rótulo do enum sem
-- alterar as linhas existentes).
ALTER TYPE "PapelUsuario" RENAME VALUE 'TECNICO' TO 'FUNCIONARIO';
