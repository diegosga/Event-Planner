ALTER TABLE "pagamentos" ADD COLUMN "descricao" TEXT;

-- Parcelas geradas na criação do evento são registradas pelo próprio cliente
UPDATE "pagamentos" p
SET "descricao" = 'Despesas iniciais do evento'
FROM "eventos" e
WHERE p."eventoId" = e."id" AND p."registradoPorId" = e."clienteId";
