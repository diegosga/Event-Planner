import { PapelUsuario } from '@prisma/client';

// Cargos que existem só para identificar a pessoa (ex.: responsável de uma
// tarefa do cronograma) — são cadastrados sem senha e não fazem login.
export const PAPEIS_SIMBOLICOS: PapelUsuario[] = ['FUNCIONARIO'];

export function ehPapelSimbolico(papel: PapelUsuario) {
  return PAPEIS_SIMBOLICOS.includes(papel);
}
