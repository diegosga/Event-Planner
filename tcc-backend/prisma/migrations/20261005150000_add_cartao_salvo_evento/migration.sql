ALTER TABLE "eventos" ADD COLUMN "cartaoSalvo" JSONB;

-- Eventos que já têm cartão em alguma parcela passam a tê-lo salvo
UPDATE "eventos" e
SET "cartaoSalvo" = (
    SELECT p."dadosDoCartao" FROM "pagamentos" p
    WHERE p."eventoId" = e."id" AND p."dadosDoCartao" IS NOT NULL
    ORDER BY p."id" DESC
    LIMIT 1
);
