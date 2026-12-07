export const FASE_PROPOSTA = ["RASCUNHO", "AGUARDANDO_APROVACAO"];

export const FASE_EXECUCAO = ["CONTRATADO", "EM_PLANEJAMENTO", "EM_EXECUCAO", "AGUARDANDO_ADITIVO"];

// Status em que o cliente pode incluir serviços por meio de um aditivo ao contrato.
export const ACEITAM_ADITIVO = ["CONTRATADO", "EM_PLANEJAMENTO", "EM_EXECUCAO"];

export const FASE_FINALIZADA = ["ENCERRADO", "CANCELADO"];

// Só no rascunho o cliente cancela na hora; a partir do envio do contrato assinado ele pede e a organização aprova.
export const CANCELAMENTO_DIRETO = ["RASCUNHO"];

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

export function canEditEvento(status) {
  return !FASE_FINALIZADA.includes(status);
}

export const TRANSICOES_VALIDAS = {
  RASCUNHO: ["AGUARDANDO_APROVACAO", "CANCELADO"],
  AGUARDANDO_APROVACAO: ["CONTRATADO", "RASCUNHO", "CANCELADO"],
  CONTRATADO: ["EM_PLANEJAMENTO", "CANCELADO"],
  EM_PLANEJAMENTO: ["EM_EXECUCAO", "CANCELADO"],
  EM_EXECUCAO: ["CANCELADO"],
  AGUARDANDO_ADITIVO: ["CANCELADO"],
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
  AGUARDANDO_ADITIVO: "Aguardando aditivo",
  ENCERRADO: "Encerrado",
  CANCELADO: "Cancelado",
};

export const STATUS_PAGAMENTO_LABELS = {
  PENDENTE: "Pendente",
  PAGO: "Pago",
  ATRASADO: "Atrasado",
  CANCELADO: "Cancelado",
  PAGAMENTO_AUTOMATICO: "Pagamento automático",
  AGUARDANDO_CONFIRMACAO: "Aguardando confirmação",
};

// Parcelas em aberto: as únicas que mudam de valor (as pagas, canceladas ou com comprovante em análise não).
export const PARCELA_EM_ABERTO = ["PENDENTE", "ATRASADO", "PAGAMENTO_AUTOMATICO"];

// Depois da contratação (e com aditivo pendente), o valor das parcelas muda por aditivo ao contrato.
export const EVENTO_ACEITA_ADITIVO_NA_PARCELA = ["CONTRATADO", "EM_PLANEJAMENTO", "EM_EXECUCAO", "AGUARDANDO_ADITIVO"];

// Item do aditivo com as mudanças de uma parcela (um só por parcela): valor, vencimento e as justificativas do cliente
// e da organização. O total do evento acompanha a diferença de valor (que é zero quando só o vencimento muda).
// A parcela fica marcada no fim da descrição ("[pagamento nº 12]"), que as telas escondem.
export const UNIDADE_AJUSTE_DE_PARCELA = "ajuste de parcela";
export const ehAjusteDeParcela = (item) => item?.unidade === UNIDADE_AJUSTE_DE_PARCELA;
export const ehItemDeParcela = ehAjusteDeParcela;
export const parcelaDoAjuste = (item) => {
  const achado = /\[pagamento nº (\d+)\]\s*$/.exec(item?.descricao ?? "");
  return achado ? Number(achado[1]) : null;
};
export const descricaoDoAjuste = (item) => (item?.descricao ?? "").replace(/\s*\[pagamento nº \d+\]\s*$/, "");

// O que o item guarda: valorDe/valorPara, vencimentoDe/vencimentoPara e as duas justificativas (todos opcionais).
const PADRAO_DO_ITEM_DE_PARCELA =
  /^(?:Valor: R\$ (-?\d+(?:\.\d+)?) → R\$ (-?\d+(?:\.\d+)?)\. )?(?:Vencimento: (\S+) → (\S+)\. )?(?:Justificativa do cliente: “([^”]*)”\. )?(?:Justificativa da organização: “([^”]*)”\. )?\[pagamento nº \d+\]\s*$/;
export const dadosDoItemDeParcela = (item) => {
  const achado = PADRAO_DO_ITEM_DE_PARCELA.exec(item?.descricao ?? "");
  if (!achado) return {};
  const [, valorDe, valorPara, vencimentoDe, vencimentoPara, justificativaCliente, justificativaOrganizacao] = achado;
  return {
    ...(valorDe !== undefined ? { valorDe: Number(valorDe), valorPara: Number(valorPara) } : {}),
    ...(vencimentoDe !== undefined ? { vencimentoDe, vencimentoPara } : {}),
    ...(justificativaCliente !== undefined ? { justificativaCliente } : {}),
    ...(justificativaOrganizacao !== undefined ? { justificativaOrganizacao } : {}),
  };
};

// O banco guarda o método como "Cartão"; aqui fica só o nome exibido na tela.
const METODO_PAGAMENTO_LABELS = {
  Cartão: "Cartão de débito/crédito",
};

export const nomeMetodoPagamento = (metodo) => METODO_PAGAMENTO_LABELS[metodo] ?? metodo;

// Linha que a organização paga ao cliente quando ele pagou mais que o valor do evento (criada pelos aditivos).
export const DESCRICAO_DEVOLUCAO = "Devolução ao cliente";
export const ehDevolucao = (pagamento) => pagamento?.descricao === DESCRICAO_DEVOLUCAO;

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
  PAGAMENTO_AUTOMATICO: "bg-blue-50 text-blue-700 border border-blue-200",
  AGUARDANDO_CONFIRMACAO: "bg-yellow-100 text-yellow-800 border border-yellow-300",
};
