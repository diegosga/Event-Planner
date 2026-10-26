import { PapelUsuario } from '@prisma/client';

export const PAPEIS_SIMBOLICOS: PapelUsuario[] = ['FUNCIONARIO'];

// Nome de cada permissão na tela; usado quando a pessoa ainda não tem cargo cadastrado.
export const NOMES_PERMISSAO: Record<PapelUsuario, string> = {
  ADMINISTRADOR: 'Administrador',
  FORNECEDOR: 'Controle do estoque e serviços próprios',
  FUNCIONARIO: 'Cargo simbólico',
  CLIENTE: 'Cliente',
};

export const cargoOuPermissao = (usuario: { cargo?: string | null; papel: PapelUsuario }) =>
  usuario.cargo?.trim() || NOMES_PERMISSAO[usuario.papel];

export function ehPapelSimbolico(papel: PapelUsuario) {
  return PAPEIS_SIMBOLICOS.includes(papel);
}
