-- CreateEnum
CREATE TYPE "PapelUsuario" AS ENUM ('CLIENTE', 'ORGANIZADOR', 'ADMINISTRADOR', 'FORNECEDOR', 'TECNICO');

-- CreateEnum
CREATE TYPE "StatusVinculo" AS ENUM ('ATIVO', 'SUSPENSO');

-- CreateEnum
CREATE TYPE "StatusEvento" AS ENUM ('RASCUNHO', 'SOLICITACAO_ENVIADA', 'EM_ANALISE', 'AGUARDANDO_APROVACAO', 'CONTRATADO', 'EM_PLANEJAMENTO', 'EM_EXECUCAO', 'ENCERRADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "TipoServico" AS ENUM ('DECORACAO', 'BEBIDA', 'ALIMENTACAO', 'SOM', 'ILUMINACAO', 'CERIMONIAL', 'OUTRO');

-- CreateEnum
CREATE TYPE "StatusTarefa" AS ENUM ('PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "StatusPagamento" AS ENUM ('PENDENTE', 'PAGO', 'ATRASADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "Visibilidade" AS ENUM ('CLIENTE', 'EQUIPE', 'FORNECEDOR', 'PRIVADO');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "papel" "PapelUsuario" NOT NULL,
    "documento" TEXT,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "contato" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizacoes" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "documento" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario_organizacao" (
    "id" SERIAL NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "organizacaoId" INTEGER NOT NULL,
    "status" "StatusVinculo" NOT NULL,
    "cadastradoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_organizacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventos" (
    "id" SERIAL NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "quantidadeConvidados" INTEGER NOT NULL,
    "local" TEXT NOT NULL,
    "dataEvento" DATE NOT NULL,
    "horarioInicio" TIME(0) NOT NULL,
    "horarioTermino" TIME(0) NOT NULL,
    "horarioMontagem" TIME(0),
    "horarioDesmontagem" TIME(0),
    "necessidadeAcessibilidade" TEXT,
    "status" "StatusEvento" NOT NULL DEFAULT 'RASCUNHO',
    "observacao" TEXT,
    "valorProposto" DECIMAL(12,2),
    "contratoUrl" TEXT,
    "contratoAceitoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participantes_evento" (
    "id" SERIAL NOT NULL,
    "usuarioId" INTEGER,
    "organizacaoId" INTEGER,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "participantes_evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historico_evento" (
    "id" SERIAL NOT NULL,
    "eventoId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "statusAnterior" "StatusEvento",
    "statusNovo" "StatusEvento" NOT NULL,
    "observacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historico_evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servicos" (
    "id" SERIAL NOT NULL,
    "organizacaoId" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "precoBase" DECIMAL(12,2) NOT NULL,
    "tipo" "TipoServico" NOT NULL,
    "disponivel" BOOLEAN NOT NULL DEFAULT true,
    "fotoUrl" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "servicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_estoque" (
    "id" SERIAL NOT NULL,
    "organizacaoId" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "quantidadeTotal" INTEGER NOT NULL DEFAULT 0,
    "quantidadeDisponivel" INTEGER NOT NULL DEFAULT 0,
    "unidade" TEXT NOT NULL,
    "fotoUrl" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "itens_estoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servico_insumos" (
    "id" SERIAL NOT NULL,
    "servicoId" INTEGER NOT NULL,
    "itemEstoqueId" INTEGER NOT NULL,
    "quantidadeNecessaria" INTEGER NOT NULL,
    "unidade" TEXT NOT NULL,

    CONSTRAINT "servico_insumos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_evento" (
    "id" SERIAL NOT NULL,
    "eventoId" INTEGER NOT NULL,
    "servicoId" INTEGER NOT NULL,
    "fornecedorId" INTEGER,
    "descricao" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "unidade" TEXT NOT NULL,
    "precoUnitario" DECIMAL(12,2) NOT NULL,
    "desconto" DECIMAL(12,2) DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "itens_evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_evento_insumos" (
    "id" SERIAL NOT NULL,
    "itemEventoId" INTEGER NOT NULL,
    "itemEstoqueId" INTEGER NOT NULL,
    "quantidadePlanejada" DECIMAL(12,3) NOT NULL,
    "unidade" TEXT NOT NULL,

    CONSTRAINT "item_evento_insumos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cronogramas" (
    "id" SERIAL NOT NULL,
    "eventoId" INTEGER NOT NULL,
    "observacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cronogramas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarefas" (
    "id" SERIAL NOT NULL,
    "cronogramaId" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "responsavelId" INTEGER,
    "dataInicio" DATE,
    "prazoFinal" DATE,
    "status" "StatusTarefa" NOT NULL DEFAULT 'PENDENTE',
    "prioridade" INTEGER NOT NULL DEFAULT 5,
    "observacao" TEXT,
    "evidenciaUrl" TEXT,
    "concluidaEm" TIMESTAMP(3),

    CONSTRAINT "tarefas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagamentos" (
    "id" SERIAL NOT NULL,
    "eventoId" INTEGER NOT NULL,
    "numeroParcela" INTEGER NOT NULL,
    "totalParcelas" INTEGER NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "vencimento" DATE NOT NULL,
    "dataPagamento" DATE,
    "status" "StatusPagamento" NOT NULL DEFAULT 'PENDENTE',
    "metodo" TEXT,
    "comprovanteUrl" TEXT,
    "registradoPorId" INTEGER,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pagamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documentos" (
    "id" SERIAL NOT NULL,
    "eventoId" INTEGER NOT NULL,
    "tarefaId" INTEGER,
    "enviadoPorId" INTEGER NOT NULL,
    "nomeArquivo" TEXT NOT NULL,
    "tipo" TEXT,
    "url" TEXT NOT NULL,
    "visibilidade" "Visibilidade" NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mensagens" (
    "id" SERIAL NOT NULL,
    "eventoId" INTEGER NOT NULL,
    "tarefaId" INTEGER,
    "enviadoPorId" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "visibilidade" "Visibilidade" NOT NULL DEFAULT 'EQUIPE',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensagens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_EventoToOrganizacao" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_EventoToOrganizacao_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_EventoToParticipanteEvento" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_EventoToParticipanteEvento_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_documento_key" ON "usuarios"("documento");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "organizacoes_documento_key" ON "organizacoes"("documento");

-- CreateIndex
CREATE INDEX "usuario_organizacao_organizacaoId_idx" ON "usuario_organizacao"("organizacaoId");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_organizacao_usuarioId_organizacaoId_key" ON "usuario_organizacao"("usuarioId", "organizacaoId");

-- CreateIndex
CREATE INDEX "eventos_clienteId_idx" ON "eventos"("clienteId");

-- CreateIndex
CREATE INDEX "eventos_status_idx" ON "eventos"("status");

-- CreateIndex
CREATE INDEX "eventos_dataEvento_idx" ON "eventos"("dataEvento");

-- CreateIndex
CREATE INDEX "participantes_evento_usuarioId_idx" ON "participantes_evento"("usuarioId");

-- CreateIndex
CREATE INDEX "participantes_evento_organizacaoId_idx" ON "participantes_evento"("organizacaoId");

-- CreateIndex
CREATE INDEX "historico_evento_eventoId_criadoEm_idx" ON "historico_evento"("eventoId", "criadoEm");

-- CreateIndex
CREATE INDEX "servicos_organizacaoId_idx" ON "servicos"("organizacaoId");

-- CreateIndex
CREATE INDEX "itens_estoque_organizacaoId_idx" ON "itens_estoque"("organizacaoId");

-- CreateIndex
CREATE UNIQUE INDEX "servico_insumos_servicoId_itemEstoqueId_key" ON "servico_insumos"("servicoId", "itemEstoqueId");

-- CreateIndex
CREATE INDEX "itens_evento_eventoId_idx" ON "itens_evento"("eventoId");

-- CreateIndex
CREATE INDEX "itens_evento_servicoId_idx" ON "itens_evento"("servicoId");

-- CreateIndex
CREATE INDEX "itens_evento_fornecedorId_idx" ON "itens_evento"("fornecedorId");

-- CreateIndex
CREATE UNIQUE INDEX "item_evento_insumos_itemEventoId_itemEstoqueId_key" ON "item_evento_insumos"("itemEventoId", "itemEstoqueId");

-- CreateIndex
CREATE UNIQUE INDEX "cronogramas_eventoId_key" ON "cronogramas"("eventoId");

-- CreateIndex
CREATE INDEX "tarefas_cronogramaId_idx" ON "tarefas"("cronogramaId");

-- CreateIndex
CREATE INDEX "tarefas_responsavelId_idx" ON "tarefas"("responsavelId");

-- CreateIndex
CREATE INDEX "tarefas_prazoFinal_idx" ON "tarefas"("prazoFinal");

-- CreateIndex
CREATE INDEX "pagamentos_eventoId_status_idx" ON "pagamentos"("eventoId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "pagamentos_eventoId_numeroParcela_key" ON "pagamentos"("eventoId", "numeroParcela");

-- CreateIndex
CREATE INDEX "documentos_eventoId_idx" ON "documentos"("eventoId");

-- CreateIndex
CREATE INDEX "documentos_tarefaId_idx" ON "documentos"("tarefaId");

-- CreateIndex
CREATE INDEX "mensagens_eventoId_criadoEm_idx" ON "mensagens"("eventoId", "criadoEm");

-- CreateIndex
CREATE INDEX "_EventoToOrganizacao_B_index" ON "_EventoToOrganizacao"("B");

-- CreateIndex
CREATE INDEX "_EventoToParticipanteEvento_B_index" ON "_EventoToParticipanteEvento"("B");

-- AddForeignKey
ALTER TABLE "usuario_organizacao" ADD CONSTRAINT "usuario_organizacao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_organizacao" ADD CONSTRAINT "usuario_organizacao_organizacaoId_fkey" FOREIGN KEY ("organizacaoId") REFERENCES "organizacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participantes_evento" ADD CONSTRAINT "participantes_evento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participantes_evento" ADD CONSTRAINT "participantes_evento_organizacaoId_fkey" FOREIGN KEY ("organizacaoId") REFERENCES "organizacoes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_evento" ADD CONSTRAINT "historico_evento_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_evento" ADD CONSTRAINT "historico_evento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servicos" ADD CONSTRAINT "servicos_organizacaoId_fkey" FOREIGN KEY ("organizacaoId") REFERENCES "organizacoes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_estoque" ADD CONSTRAINT "itens_estoque_organizacaoId_fkey" FOREIGN KEY ("organizacaoId") REFERENCES "organizacoes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_insumos" ADD CONSTRAINT "servico_insumos_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_insumos" ADD CONSTRAINT "servico_insumos_itemEstoqueId_fkey" FOREIGN KEY ("itemEstoqueId") REFERENCES "itens_estoque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_evento" ADD CONSTRAINT "itens_evento_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_evento" ADD CONSTRAINT "itens_evento_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_evento" ADD CONSTRAINT "itens_evento_fornecedorId_fkey" FOREIGN KEY ("fornecedorId") REFERENCES "organizacoes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_evento_insumos" ADD CONSTRAINT "item_evento_insumos_itemEventoId_fkey" FOREIGN KEY ("itemEventoId") REFERENCES "itens_evento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_evento_insumos" ADD CONSTRAINT "item_evento_insumos_itemEstoqueId_fkey" FOREIGN KEY ("itemEstoqueId") REFERENCES "itens_estoque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cronogramas" ADD CONSTRAINT "cronogramas_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarefas" ADD CONSTRAINT "tarefas_cronogramaId_fkey" FOREIGN KEY ("cronogramaId") REFERENCES "cronogramas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarefas" ADD CONSTRAINT "tarefas_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagamentos" ADD CONSTRAINT "pagamentos_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagamentos" ADD CONSTRAINT "pagamentos_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_tarefaId_fkey" FOREIGN KEY ("tarefaId") REFERENCES "tarefas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_enviadoPorId_fkey" FOREIGN KEY ("enviadoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_tarefaId_fkey" FOREIGN KEY ("tarefaId") REFERENCES "tarefas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_enviadoPorId_fkey" FOREIGN KEY ("enviadoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_EventoToOrganizacao" ADD CONSTRAINT "_EventoToOrganizacao_A_fkey" FOREIGN KEY ("A") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_EventoToOrganizacao" ADD CONSTRAINT "_EventoToOrganizacao_B_fkey" FOREIGN KEY ("B") REFERENCES "organizacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_EventoToParticipanteEvento" ADD CONSTRAINT "_EventoToParticipanteEvento_A_fkey" FOREIGN KEY ("A") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_EventoToParticipanteEvento" ADD CONSTRAINT "_EventoToParticipanteEvento_B_fkey" FOREIGN KEY ("B") REFERENCES "participantes_evento"("id") ON DELETE CASCADE ON UPDATE CASCADE;
