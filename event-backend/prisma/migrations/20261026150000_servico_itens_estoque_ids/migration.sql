-- O serviço passa a guardar os ids dos itens do estoque que usa, no lugar da tabela de ligação.
ALTER TABLE "servicos" ADD COLUMN "itensEstoqueIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- Mantém as ligações já existentes ("A" = item do estoque, "B" = serviço).
UPDATE "servicos" s
SET "itensEstoqueIds" = rel.ids
FROM (
    SELECT "B" AS "servicoId", array_agg("A" ORDER BY "A") AS ids
    FROM "_ItemEstoqueToServico"
    GROUP BY "B"
) rel
WHERE s."id" = rel."servicoId";

-- DropTable
DROP TABLE "_ItemEstoqueToServico";
