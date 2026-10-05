UPDATE "documentos" SET "tipo" = 'Evidencia de tarefa' WHERE "tarefaId" IS NOT NULL AND "tipo" = 'COMPROVANTE';
