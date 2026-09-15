import {
  getFase,
  STATUS_LABELS,
  STATUS_PAGAMENTO_LABELS,
  FASE_BADGE_CLASSES,
  STATUS_PAGAMENTO_BADGE_CLASSES,
} from "#lib/eventoFase.js";

// Badge padronizado de status de evento — usado tanto na lista quanto no
// detalhe. O estilo é definido pela FASE (proposta/execução/finalizada),
// não pelo status individual, para o usuário escanear a lista rapidamente.
export function StatusBadge({ status }) {
  const fase = getFase(status);
  const classe = FASE_BADGE_CLASSES[fase] ?? "bg-gray-100 text-gray-600 border border-gray-200";
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${classe}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

// Badge para o status de um Pagamento (PENDENTE/PAGO/ATRASADO/CANCELADO).
export function StatusPagamentoBadge({ status }) {
  const classe =
    STATUS_PAGAMENTO_BADGE_CLASSES[status] ?? "bg-gray-100 text-gray-600 border border-gray-200";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${classe}`}>
      {STATUS_PAGAMENTO_LABELS[status] ?? status}
    </span>
  );
}
