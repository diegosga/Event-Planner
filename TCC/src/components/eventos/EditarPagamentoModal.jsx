import { useState } from "react";
import { apiFetch } from "#lib/api.js";

const paraInputData = (data) => ((data ?? "").includes("/") ? data.split("/").reverse().join("-") : data ?? "");

export function EditarPagamentoModal({ pagamento, token, onAtualizado }) {
  const [aberto, setAberto] = useState(false);
  const [descricao, setDescricao] = useState(pagamento.descricao || "");
  const [valor, setValor] = useState(pagamento.valor);
  const [vencimento, setVencimento] = useState(paraInputData(pagamento.vencimento));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const abrirModal = () => {
    setDescricao(pagamento.descricao || "");
    setValor(pagamento.valor);
    setVencimento(paraInputData(pagamento.vencimento));
    setErro("");
    setAberto(true);
  };

  const fecharModal = () => {
    if (enviando) return;
    setAberto(false);
  };

  const salvar = async (e) => {
    e.preventDefault();
    if (!vencimento || Number(valor) <= 0) {
      setErro("Informe um valor maior que zero e uma data de vencimento.");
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
          descricao: descricao.trim() || null,
          valor: Number(valor),
          vencimento: vencimento.split("-").reverse().join("/"),
          metodo: pagamento.metodo,
          registradoPorId: pagamento.registradoPorId,
          status: pagamento.status,
          comprovanteUrl: pagamento.comprovanteUrl,
          dataPagamento: pagamento.dataPagamento,
          prorrogacaoSolicitada: false,
          motivoProrrogacao: null,
        },
      });
      onAtualizado?.(atualizado);
      setAberto(false);
    } catch (err) {
      setErro(err.message || "Erro ao atualizar o pagamento.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className="block w-full text-center text-slate-700 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-gray-300 text-sm cursor-pointer whitespace-nowrap hover:bg-gray-100 transition-colors"
      >
        Editar
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={fecharModal}
        >
          <form
            onSubmit={salvar}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Editar pagamento</h3>
              <button
                type="button"
                onClick={fecharModal}
                className="cursor-pointer text-slate-400 hover:text-slate-600"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            {pagamento.prorrogacaoSolicitada && (
              <div className="bg-amber-50 text-amber-800 text-sm p-3 rounded border border-amber-200 space-y-1">
                <p className="font-medium">Prorrogação solicitada pelo cliente</p>
                {pagamento.motivoProrrogacao && <p>{pagamento.motivoProrrogacao}</p>}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Descrição do pagamento</label>
              <textarea
                rows={2}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Valor (R$)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Novo vencimento
              </label>
              <input
                type="date"
                value={vencimento}
                onChange={(e) => setVencimento(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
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
              {enviando ? "Salvando..." : "Salvar alterações"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
