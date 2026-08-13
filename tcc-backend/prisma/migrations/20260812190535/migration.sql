-- CreateTable
CREATE TABLE "prod_e_serv" (
    "id" SERIAL NOT NULL,
    "tipo" TEXT NOT NULL,
    "foto" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "quantidade" INTEGER,

    CONSTRAINT "prod_e_serv_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventos" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "qtd_pessoas" INTEGER NOT NULL,
    "servico" TEXT NOT NULL,
    "detalhes" TEXT NOT NULL,
    "decoracao" TEXT NOT NULL,
    "bebida" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "descricao" TEXT NOT NULL,

    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id")
);
