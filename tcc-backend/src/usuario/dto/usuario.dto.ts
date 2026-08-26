import { PapelUsuario } from '@prisma/client';
import { StatusVinculo } from '@prisma/client';
export type UsuarioResponseDto = {
  id?: number;
  nome: string;
  senhaHash:string;
  papel: PapelUsuario;
  documento?: string | null;
  nomeUsuario: string;
  email: string;
  contato?: string | null;
  usuario: string;
  ativo: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
}
export type UsuarioOrganizacaoResponseDto = {
  id?: number;
  usuarioId: number;
  organizacaoId: number;
  status: StatusVinculo;
  cadastradoEm: Date;
}