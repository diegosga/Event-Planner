
export type OrganizacaoResponseDto ={
  id: number;
  nome: string;
  documento?: string | null;
  criadoEm: string;
  atualizadoEm: string;
}