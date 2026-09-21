-- Remove participante_evento rows that were never linked to an evento
-- (orphaned rows created by the bug where ParticipanteEvento was created
-- without connecting it to the Evento many-to-many relation).
DELETE FROM "participantes_evento" p
WHERE NOT EXISTS (
  SELECT 1 FROM "_EventoToParticipanteEvento" j WHERE j."B" = p.id
);

-- AlterTable: add the new explicit eventoId column
ALTER TABLE "participantes_evento" ADD COLUMN "eventoId" INTEGER;

-- Backfill eventoId for any remaining rows from the old implicit join table
UPDATE "participantes_evento" p
SET "eventoId" = j."A"
FROM "_EventoToParticipanteEvento" j
WHERE j."B" = p.id;

-- Now that every remaining row has an eventoId, enforce NOT NULL
ALTER TABLE "participantes_evento" ALTER COLUMN "eventoId" SET NOT NULL;

-- Drop the old implicit many-to-many join table
DROP TABLE "_EventoToParticipanteEvento";

-- CreateIndex
CREATE INDEX "participantes_evento_eventoId_idx" ON "participantes_evento"("eventoId");

-- CreateIndex (unique per evento/usuario, avoids duplicate participante rows)
CREATE UNIQUE INDEX "participantes_evento_eventoId_usuarioId_key" ON "participantes_evento"("eventoId", "usuarioId");

-- AddForeignKey
ALTER TABLE "participantes_evento" ADD CONSTRAINT "participantes_evento_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
