-- CreateTable
CREATE TABLE "servicos" (
    "id" SERIAL NOT NULL,
    "foto" TEXT[],
    "nome" TEXT NOT NULL,
    "qtd_bool" BOOLEAN NOT NULL,
    "preco" DOUBLE PRECISION NOT NULL,
    "origem" TEXT NOT NULL,
    "quantidade" INTEGER,

    CONSTRAINT "servicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prod" (
    "id" SERIAL NOT NULL,
    "foto" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "quantidade" INTEGER,

    CONSTRAINT "prod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventos" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "documento" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "qtd_pessoas" INTEGER NOT NULL,
    "servico" JSONB[],
    "detalhes" TEXT NOT NULL,
    "decoracao" JSONB[],
    "bebida" TEXT[],
    "valor" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id")
);
