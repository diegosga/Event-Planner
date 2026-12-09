import { useState } from "react";
import dayjs from "dayjs";
import { apiFetch } from "#lib/api.js";

const vazio = { descricao: "", valor: "", numeroParcela: "", totalParcelas: "", vencimento: "" };

export function SolicitarPagamentoModal({ eventoId, token, registradoPorId, onCriado }) {
  const [aberto, setAberto] = useState(false);
  const [campos, setCampos] = useState(vazio);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const set = (campo) => (e) => setCampos((prev) => ({ ...prev, [campo]: e.target.value }));

  const fechar = () => {
    setAberto(false);
    setCampos(vazio);
    setErro("");
  };

  const confirmar = async () => {
    setErro("");
    const descricao = campos.descricao.trim();
    if (!descricao) {
      setErro("Informe a descrição do pagamento.");
      return;
    }
    const valor = Number(campos.valor);
    if (!campos.valor || Number.isNaN(valor) || valor <= 0) {
      setErro("Informe um valor válido.");
      return;
    }
    setEnviando(true);
    try {
      const pagamento = await apiFetch("/pagamentos", {
        token,
        method: "POST",
        body: {
          eventoId,
          descricao,
          valor,
          numeroParcela: campos.numeroParcela ? Number(campos.numeroParcela) : null,
          totalParcelas: campos.totalParcelas ? Number(campos.totalParcelas) : null,
          vencimento: campos.vencimento ? dayjs(campos.vencimento).format("DD/MM/YYYY") : null,
          metodo: null,
          status: "PENDENTE",
          registradoPorId,
        },
      });
      onCriado?.(pagamento);
      fechar();
    } catch (err) {
      setErro(err.message || "Erro ao solicitar pagamento.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <button className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
        type="button"
        onClick={() => setAberto(true)}
      >
        Solicitar pagamento
      </button>

      {aberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-800">Solicitar pagamento</h3>

            {erro && (
              <div className="bg-red-50 text-red-600 text-sm p-2 rounded-lg border border-red-200">
                {erro}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-sm font-medium">Descrição do pagamento</label>
              <textarea
                rows={2}
                value={campos.descricao}
                onChange={set("descricao")}
                placeholder="Ex.: Aluguel de equipamentos de som"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Valor (R$)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={campos.valor}
                onChange={set("valor")}
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Nº da parcela</label>
                <input
                  type="number"
                  min="1"
                  value={campos.numeroParcela}
                  onChange={set("numeroParcela")}
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Total de parcelas</label>
                <input
                  type="number"
                  min="1"
                  value={campos.totalParcelas}
                  onChange={set("totalParcelas")}
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Vencimento</label>
              <input
                type="date"
                value={campos.vencimento}
                onChange={set("vencimento")}
                className="w-full rounded-lg border border-gray-300 p-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
                type="button"
                onClick={fechar}
              >
                Cancelar
              </button>
              <button className="cursor-pointer inline-flex shrink-0 items-center justify-center border border-transparent bg-clip-padding whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700"
                type="button"
                disabled={enviando}
                onClick={confirmar}
              >
                {enviando ? "Enviando..." : "Solicitar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
