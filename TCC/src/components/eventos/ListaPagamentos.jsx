import { useMemo } from "react";
import dayjs from "dayjs";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { StatusPagamentoBadge } from "./StatusBadge";
import { ComprovanteUpload } from "./ComprovanteUpload";
import { DetalhePagamentoModal } from "./DetalhePagamentoModal";

const COMPROVANTES_BUCKET = "Contrato";

export function ListaPagamentos({ pagamentos, role, userId, token, podePagar, onAtualizado }) {
  const visiveis = useMemo(() => {
    if (role === "ADMINISTRADOR" || role === "CLIENTE") return pagamentos;
    return pagamentos.filter((p) => p.registradoPorId === userId);
  }, [pagamentos, role, userId]);

  const enviarComprovante = async (pagamento, file) => {

    const url = await uploadArquivoPublico({
      token,
      bucket: COMPROVANTES_BUCKET,
      pasta: `comprovantes-pagamento/${pagamento.eventoId}`,
      arquivo: file,
    });
    const atualizado = await apiFetch(`/pagamentos/${pagamento.id}`, {
      token,
      method: "PUT",
      body: {
        eventoId: pagamento.eventoId,
        numeroParcela: pagamento.numeroParcela,
        totalParcelas: pagamento.totalParcelas,
        valor: pagamento.valor,
        vencimento: pagamento.vencimento,
        metodo: pagamento.metodo,
        registradoPorId: pagamento.registradoPorId,
        comprovanteUrl: url,
        dataPagamento: dayjs().format("YYYY-MM-DD"),
        status: "PAGO",
      },
    });
    onAtualizado?.(atualizado);
  };

  if (visiveis.length === 0) {
    return <p className="text-sm text-gray-500">Nenhum pagamento solicitado até o momento.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead>
          <tr className="divide-x divide-gray-200 bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-600">
            <th className="px-4 py-3">Parcela</th>
            <th className="px-4 py-3">Valor</th>
            <th className="px-4 py-3">Vencimento</th>
            <th className="px-4 py-3">Método</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {visiveis.map((p) => (
            <tr key={p.id} className="divide-x divide-gray-200">
              <td className="whitespace-nowrap align-middle px-4 py-3">
                {p.numeroParcela ? `${p.numeroParcela}${p.totalParcelas ? `/${p.totalParcelas}` : ""}` : "—"}
              </td>
              <td className="whitespace-nowrap align-middle px-4 py-3 font-medium">R$ {Number(p.valor).toFixed(2)}</td>
              <td className="whitespace-nowrap align-middle px-4 py-3 text-slate-500">{p.vencimento || "—"}</td>
              <td className="whitespace-nowrap align-middle px-4 py-3 text-slate-500">{p.metodo || "—"}</td>
              <td className="whitespace-nowrap align-middle px-4 py-3">
                <StatusPagamentoBadge status={p.status} />
              </td>
              <td className="whitespace-nowrap align-middle px-4 py-3 text-right">
                <div className="flex flex-col items-stretch justify-center gap-1">
                  <DetalhePagamentoModal
                    pagamento={p}
                    token={token}
                    podeEscolherMetodo={podePagar}
                    onAtualizado={onAtualizado}
                  />
                  {podePagar && (p.status === "PENDENTE" || p.status === "ATRASADO") ? (
                    <ComprovanteUpload
                      label="Enviar comprovante"
                      className=""
                      onUpload={(file) => enviarComprovante(p, file)}
                    />
                  ) : p.comprovanteUrl ? (
                    <a
                      href={p.comprovanteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-amber-700 underline text-xs"
                    >
                      Ver comprovante
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
