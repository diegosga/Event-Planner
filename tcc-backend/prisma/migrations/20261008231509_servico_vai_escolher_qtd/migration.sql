-- AlterTable
ALTER TABLE "servicos" ADD COLUMN     "unidade" TEXT,
ADD COLUMN     "vaiEscolherQtd" BOOLEAN NOT NULL DEFAULT false;

-- Serviços já existentes: os vinculados a um item de estoque (e que não são por pessoa)
-- continuam permitindo escolher a quantidade, usando a unidade do item de estoque.
UPDATE "servicos" s
SET "vaiEscolherQtd" = true,
    "unidade" = ie."unidade"
FROM "_ItemEstoqueToServico" rel
JOIN "itens_estoque" ie ON ie."id" = rel."A"
WHERE rel."B" = s."id" AND s."porPessoa" = false;

UPDATE "servicos" SET "unidade" = '' WHERE "vaiEscolherQtd" = false;
