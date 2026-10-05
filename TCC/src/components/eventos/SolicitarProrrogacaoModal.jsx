import { useState } from "react";
import { apiFetch } from "#lib/api.js";

export function SolicitarProrrogacaoModal({ pagamento, token, onAtualizado }) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const fecharModal = () => {
    if (enviando) return;
    setAberto(false);
    setMotivo("");
    setErro("");
  };

  const enviarSolicitacao = async (e) => {
    e.preventDefault();
    if (!motivo.trim()) {
      setErro("Descreva o motivo da solicitação.");
      return;
    }
    setErro("");
    setEnviando(true);
    try {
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
          status: pagamento.status,
          comprovanteUrl: pagamento.comprovanteUrl,
          dataPagamento: pagamento.dataPagamento,
          prorrogacaoSolicitada: true,
          motivoProrrogacao: motivo.trim(),
        },
      });
      onAtualizado?.(atualizado);
      setAberto(false);
      setMotivo("");
    } catch (err) {
      setErro(err.message || "Erro ao solicitar a prorrogação.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="block w-full text-center text-amber-700 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-amber-300 text-sm cursor-pointer whitespace-nowrap hover:bg-amber-50 transition-colors"
      >
        Solicitar prorrogação
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={fecharModal}
        >
          <form
            onSubmit={enviarSolicitacao}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Solicitar prorrogação</h3>
              <button
                type="button"
                onClick={fecharModal}
                className="cursor-pointer text-slate-400 hover:text-slate-600"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            <div className="text-sm text-slate-600 space-y-1">
              <p>
                Parcela:{" "}
                {pagamento.numeroParcela
                  ? `${pagamento.numeroParcela}${
                      pagamento.totalParcelas ? `/${pagamento.totalParcelas}` : ""
                    }`
                  : "—"}
              </p>
              <p>Vencimento atual: {pagamento.vencimento || "—"}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Motivo da solicitação
              </label>
              <textarea
                rows={3}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Explique por que precisa de mais prazo para pagar essa parcela..."
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {erro && (
              <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">
                {erro}
              </div>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="cursor-pointer w-full bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-amber-700 text-white text-sm font-semibold rounded py-2 transition-colors"
            >
              {enviando ? "Enviando..." : "Enviar solicitação"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
