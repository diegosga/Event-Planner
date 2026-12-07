import { useState } from "react";
import dayjs from "dayjs";
import { apiFetch } from "#lib/api.js";

const paraInputData = (data) => ((data ?? "").includes("/") ? data.split("/").reverse().join("-") : data ?? "");

// A nova data só pode ser depois do vencimento atual.
function menorDataPermitida(vencimento) {
  const atual = dayjs(paraInputData(vencimento));
  return (atual.isValid() ? atual : dayjs()).add(1, "day").format("YYYY-MM-DD");
}

// É só o pedido, com a data e o motivo. Quando a organização aprova, o vencimento muda e o aditivo é gerado para o
// cliente assinar; se recusar, o cliente vê o motivo. Até a decisão, o cliente pode cancelar o pedido.
export function SolicitarProrrogacaoModal({ pagamento, token, onAtualizado }) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [novoVencimento, setNovoVencimento] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const noCartao = pagamento.status === "PAGAMENTO_AUTOMATICO";
  const minimo = menorDataPermitida(pagamento.vencimento);

  const fecharModal = () => {
    if (enviando) return;
    setAberto(false);
    setMotivo("");
    setNovoVencimento("");
    setErro("");
  };

  const enviarSolicitacao = async (e) => {
    e.preventDefault();
    if (!novoVencimento || novoVencimento < minimo) {
      setErro("Informe uma nova data depois do vencimento atual.");
      return;
    }
    if (motivo.trim().length < 3) {
      setErro("Descreva o motivo da solicitação.");
      return;
    }
    setErro("");
    setEnviando(true);
    try {
      const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/prorrogacao`, {
        token,
        method: "POST",
        body: { motivo: motivo.trim(), novoVencimento: novoVencimento.split("-").reverse().join("/") },
      });
      onAtualizado?.(atualizado);
      setAberto(false);
      setMotivo("");
      setNovoVencimento("");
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
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4 text-left whitespace-normal"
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

            <div className="text-base font-medium text-slate-700 space-y-1">
              <p>
                Parcela:{" "}
                {pagamento.numeroParcela
                  ? `${pagamento.numeroParcela}${
                      pagamento.totalParcelas ? `/${pagamento.totalParcelas}` : ""
                    }`
                  : "—"}
              </p>
              <p>Vencimento atual: {pagamento.vencimento || "—"}</p>
              {noCartao && <p>Forma de pagamento: cartão (cobrança automática no vencimento)</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nova data de vencimento</label>
              <input
                type="date"
                min={minimo}
                value={novoVencimento}
                onChange={(e) => setNovoVencimento(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Motivo da solicitação
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Explique por que precisa de mais prazo para pagar essa parcela..."
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded p-2">
              A organização vai analisar o pedido. Se aprovar, o vencimento muda e um aditivo ao contrato é gerado,
              com o seu motivo, para você assinar. Até lá, você pode cancelar o pedido.
              {noCartao && " No cartão, a cobrança automática passa para a nova data."}
            </p>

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
