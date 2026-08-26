
export type OrganizacaoResponseDto ={
  id: number;
  nome: string;
  documento?: string | null;
  tipo: string;
  ativo: boolean;
  criadoEm: Date;
  atualizadoEm: Date;
}