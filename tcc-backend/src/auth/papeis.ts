import { PapelUsuario } from '@prisma/client';

export const PAPEIS_SIMBOLICOS: PapelUsuario[] = ['FUNCIONARIO'];

export function ehPapelSimbolico(papel: PapelUsuario) {
  return PAPEIS_SIMBOLICOS.includes(papel);
}
