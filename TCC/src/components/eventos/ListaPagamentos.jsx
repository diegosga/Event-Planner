import { useMemo } from "react";
import dayjs from "dayjs";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { StatusPagamentoBadge } from "./StatusBadge";
import { ComprovanteUpload } from "./ComprovanteUpload";
import { DetalhePagamentoModal } from "./DetalhePagamentoModal";
import { SolicitarProrrogacaoModal } from "./SolicitarProrrogacaoModal";
import { EditarPagamentoModal } from "./EditarPagamentoModal";
import { CartaoCreditoModal } from "./CartaoCreditoModal";

const COMPROVANTES_BUCKET = "Contrato";

export function ListaPagamentos({ pagamentos, role, userId, token, podePagar, onAtualizado, onListaAtualizada }) {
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
              <td className="whitespace-nowrap align-middle px-4 py-3 text-slate-500">
                {p.vencimento || "—"}
                {p.prorrogacaoSolicitada && (
                  <span
                    title={p.motivoProrrogacao || "Prorrogação solicitada"}
                    className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-amber-700"
                  >
                    Prorrogação pedida
                  </span>
                )}
              </td>
              <td className="whitespace-nowrap align-middle px-4 py-3 text-slate-500">
                {p.cartao ? `Cartão final ${p.cartao.final}` : p.metodo || "—"}
              </td>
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
                    onListaAtualizada={onListaAtualizada}
                  />
                  {role === "ADMINISTRADOR" && (
                    <EditarPagamentoModal pagamento={p} token={token} onAtualizado={onAtualizado} />
                  )}
                  {role === "CLIENTE" && podePagar && p.status === "DEBITO_AUTOMATICO" && (
                    <>
                      <CartaoCreditoModal
                        eventoId={p.eventoId}
                        token={token}
                        label="Alterar dados do cartão"
                        className="block w-full text-center text-blue-700 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-blue-300 text-sm cursor-pointer whitespace-nowrap hover:bg-blue-50 transition-colors"
                        onSalvo={onListaAtualizada}
                      />
                      
                    </>
                  )}
                  {role === "CLIENTE" &&
                    podePagar &&
                    (p.status === "PENDENTE" || p.status === "ATRASADO") &&
                    !p.prorrogacaoSolicitada && (
                      <SolicitarProrrogacaoModal pagamento={p} token={token} onAtualizado={onAtualizado} />
                    )}
                  {podePagar && (p.status === "PENDENTE" || p.status === "ATRASADO") && p.metodo && p.metodo !== "Cartão" ? (
                    <ComprovanteUpload
                      label="Enviar comprovante"
                      textSets = "text-sm text-gray-700 "
                      className="bg-white border border-gray-600 py-0.5 px-1 rounded-lg transition-colors hover:bg-gray-100"
                      onUpload={(file) => enviarComprovante(p, file)}
                    />
                  ) : p.comprovanteUrl&&(
                    <a
                      href={p.comprovanteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block w-full text-center text-amber-700 bg-amber-200 py-0.5 px-2.5 rounded-lg leading-6 border text-base cursor-pointer whitespace-nowrap"
                    >
                      Ver comprovante
                    </a>
                  ) }
                  {podePagar && p.metodo && p.status !== "PAGO" && (
                    <DetalhePagamentoModal
                      pagamento={p}
                      token={token}
                      podeEscolherMetodo={podePagar}
                      onAtualizado={onAtualizado}
                      alterarMetodo
                    />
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
