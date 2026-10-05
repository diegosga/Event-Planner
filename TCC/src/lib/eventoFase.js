// Centraliza a lógica de "fase" do evento, derivada do status (StatusEvento
// no schema do Prisma). Todos os componentes de lista/detalhe de eventos
// devem importar daqui em vez de duplicar essas listas/condicionais.

export const FASE_PROPOSTA = ["RASCUNHO", "AGUARDANDO_APROVACAO"];

export const FASE_EXECUCAO = ["CONTRATADO", "EM_PLANEJAMENTO", "EM_EXECUCAO"];

export const FASE_FINALIZADA = ["ENCERRADO", "CANCELADO"];

export const FASES = {
  PROPOSTA: "PROPOSTA",
  EXECUCAO: "EXECUCAO",
  FINALIZADA: "FINALIZADA",
};

export function getFase(status) {
  if (FASE_PROPOSTA.includes(status)) return FASES.PROPOSTA;
  if (FASE_EXECUCAO.includes(status)) return FASES.EXECUCAO;
  if (FASE_FINALIZADA.includes(status)) return FASES.FINALIZADA;
  return null;
}

// Regra absoluta: nenhum cargo edita um evento ENCERRADO ou CANCELADO.
// Qualquer tela/componente de edição deve checar isso antes de liberar
// campos, botões de ação, criação de cronograma/tarefa, upload etc.
export function canEditEvento(status) {
  return !FASE_FINALIZADA.includes(status);
}

// Máquina de estados do evento. Espelha as transições validadas no backend
// (EventosService.update) — qualquer novo botão de ação na UI deve checar
// esse mapa antes de oferecer a transição, para não mostrar uma ação que o
// backend vai rejeitar.
export const TRANSICOES_VALIDAS = {
  RASCUNHO: ["AGUARDANDO_APROVACAO", "CANCELADO"],
  AGUARDANDO_APROVACAO: ["CONTRATADO", "RASCUNHO", "CANCELADO"],
  CONTRATADO: ["EM_PLANEJAMENTO", "CANCELADO"],
  EM_PLANEJAMENTO: ["EM_EXECUCAO", "CANCELADO"],
  EM_EXECUCAO: ["ENCERRADO", "CANCELADO"],
  ENCERRADO: [],
  CANCELADO: [],
};

export function podeTransicionar(statusAtual, statusNovo) {
  return Boolean(TRANSICOES_VALIDAS[statusAtual]?.includes(statusNovo));
}

export const STATUS_LABELS = {
  RASCUNHO: "Rascunho",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  CONTRATADO: "Contratado",
  EM_PLANEJAMENTO: "Em planejamento",
  EM_EXECUCAO: "Em execução",
  ENCERRADO: "Encerrado",
  CANCELADO: "Cancelado",
};

export const STATUS_PAGAMENTO_LABELS = {
  PENDENTE: "Pendente",
  PAGO: "Pago",
  ATRASADO: "Atrasado",
  CANCELADO: "Cancelado",
  DEBITO_AUTOMATICO: "Débito automático",
};

// Estilos visualmente distintos por grupo de fase, usados pelo StatusBadge
// tanto na lista quanto no detalhe do evento.
export const FASE_BADGE_CLASSES = {
  [FASES.PROPOSTA]: "bg-blue-50 text-blue-700 border border-blue-200",
  [FASES.EXECUCAO]: "bg-green-50 text-green-700 border border-green-200",
  [FASES.FINALIZADA]: "bg-slate-100 text-slate-500 border border-slate-200",
};

export const STATUS_PAGAMENTO_BADGE_CLASSES = {
  PENDENTE: "bg-amber-50 text-amber-700 border border-amber-200",
  PAGO: "bg-green-50 text-green-700 border border-green-200",
  ATRASADO: "bg-red-50 text-red-700 border border-red-200",
  CANCELADO: "bg-slate-100 text-slate-500 border border-slate-200",
  DEBITO_AUTOMATICO: "bg-blue-50 text-blue-700 border border-blue-200",
};
