import { useState } from "react";
import { apiFetch } from "#lib/api.js";
import { Button } from "../ui/button";

const METODOS = ["Pix", "Boleto", "Transferência"];

const vazio = { valor: "", numeroParcela: "", totalParcelas: "", vencimento: "", metodo: "" };

// Modal de "Solicitar pagamento ao cliente", disponível para Organizador,
// Administrador, Fornecedor e Técnico durante a fase de execução. Cria um
// registro em Pagamento com status PENDENTE; dataPagamento/comprovanteUrl
// só são preenchidos depois, quando o cliente efetivamente paga.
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
    const valor = Number(campos.valor);
    if (!campos.valor || Number.isNaN(valor) || valor <= 0) {
      setErro("Informe um valor válido.");
      return;
    }
    setEnviando(true);
    try {
      // Chamada real: POST /pagamentos (tabela Pagamento).
      const pagamento = await apiFetch("/pagamentos", {
        token,
        method: "POST",
        body: {
          eventoId,
          valor,
          numeroParcela: campos.numeroParcela ? Number(campos.numeroParcela) : null,
          totalParcelas: campos.totalParcelas ? Number(campos.totalParcelas) : null,
          vencimento: campos.vencimento || null,
          metodo: campos.metodo || null,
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
      <Button
        type="button"
        onClick={() => setAberto(true)}
        className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
      >
        Solicitar pagamento
      </Button>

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

            <div className="space-y-2">
              <label className="text-sm font-medium">Método</label>
              <select
                value={campos.metodo}
                onChange={set("metodo")}
                className="w-full rounded-lg border border-gray-300 p-2 text-sm"
              >
                <option value="">Não especificado</option>
                {METODOS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                onClick={fechar}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={enviando}
                onClick={confirmar}
                className="px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700"
              >
                {enviando ? "Enviando..." : "Solicitar"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
