ALTER TABLE "pagamentos" ADD COLUMN "prorrogacaoSolicitada" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "pagamentos" ADD COLUMN "motivoProrrogacao" TEXT;
