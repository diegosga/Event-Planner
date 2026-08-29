
export type OrganizacaoResponseDto ={
  id: number;
  nome: string;
  documento?: string | null;
  criadoEm: Date;
  atualizadoEm: Date;
}