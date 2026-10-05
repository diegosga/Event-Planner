import {
  getFase,
  STATUS_LABELS,
  STATUS_PAGAMENTO_LABELS,
  FASE_BADGE_CLASSES,
  STATUS_PAGAMENTO_BADGE_CLASSES,
} from "#lib/eventoFase.js";

export function StatusBadge({ status }) {
  const fase = getFase(status);
  const classe = FASE_BADGE_CLASSES[fase] ?? "bg-gray-100 text-gray-600 border border-gray-200";
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${classe}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function StatusPagamentoBadge({ status }) {
  const classe =
    STATUS_PAGAMENTO_BADGE_CLASSES[status] ?? "bg-gray-100 text-gray-600 border border-gray-200";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${classe}`}>
      {STATUS_PAGAMENTO_LABELS[status] ?? status}
    </span>
  );
}
