import { useState } from "react";
import { apiFetch } from "#lib/api.js";

export function formatarNumeroCartao(valor) {
  return valor
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(.{4})(?=.)/g, "$1 ");
}

export function formatarValidade(valor) {
  const digitos = valor.replace(/\D/g, "").slice(0, 4);
  if (digitos.length <= 2) return digitos;
  return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
}

const CARTAO_VAZIO = { numero: "", nome: "", validade: "", cvv: "" };

// Cadastra ou troca o cartão do débito automático. O backend aplica o
// cartão às parcelas não pagas sem método escolhido (ou já no cartão) e
// devolve a lista inteira de pagamentos atualizada.
export function CartaoCreditoModal({ eventoId, token, label, className, onSalvo }) {
  const [aberto, setAberto] = useState(false);
  const [dadosCartao, setDadosCartao] = useState(CARTAO_VAZIO);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const cartaoValido =
    dadosCartao.numero.replace(/\D/g, "").length === 16 &&
    dadosCartao.nome.trim().length > 2 &&
    dadosCartao.validade.length === 5 &&
    dadosCartao.cvv.length >= 3;

  const fecharModal = () => {
    if (enviando) return;
    setAberto(false);
    setDadosCartao(CARTAO_VAZIO);
    setErro("");
  };

  const salvar = async (e) => {
    e.preventDefault();
    if (!cartaoValido) return;
    setErro("");
    setEnviando(true);
    try {
      const pagamentos = await apiFetch(`/pagamentos/evento/${eventoId}/cartao`, {
        token,
        method: "PUT",
        body: { ...dadosCartao, numero: dadosCartao.numero.replace(/\D/g, "") },
      });
      onSalvo?.(pagamentos);
      setAberto(false);
      setDadosCartao(CARTAO_VAZIO);
    } catch (err) {
      setErro(err.message || "Erro ao salvar os dados do cartão.");
    } finally {
      setEnviando(false);
    }
  };

  const inputCls =
    "w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500";

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className={className}>
        {label}
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={fecharModal}
        >
          <form
            onSubmit={salvar}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-3 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Dados do cartão</h3>
              <button
                type="button"
                onClick={fecharModal}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-500">
              As parcelas sem forma de pagamento escolhida passarão para este cartão, e as pendentes
              serão cobradas em débito automático.
              Ambiente de simulação: nenhuma cobrança real é feita.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Número do cartão</label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0000 0000 0000 0000"
                value={dadosCartao.numero}
                onChange={(e) => setDadosCartao((d) => ({ ...d, numero: formatarNumeroCartao(e.target.value) }))}
                className={inputCls}
                maxLength={19}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nome impresso no cartão</label>
              <input
                type="text"
                placeholder="Nome como no cartão"
                value={dadosCartao.nome}
                onChange={(e) => setDadosCartao((d) => ({ ...d, nome: e.target.value.toUpperCase() }))}
                className={inputCls}
                required
              />
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-600 mb-1">Validade</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="MM/AA"
                  value={dadosCartao.validade}
                  onChange={(e) => setDadosCartao((d) => ({ ...d, validade: formatarValidade(e.target.value) }))}
                  className={inputCls}
                  maxLength={5}
                  required
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-600 mb-1">CVV</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="000"
                  value={dadosCartao.cvv}
                  onChange={(e) =>
                    setDadosCartao((d) => ({ ...d, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) }))
                  }
                  className={inputCls}
                  maxLength={4}
                  required
                />
              </div>
            </div>

            {erro && (
              <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">{erro}</div>
            )}

            <button
              type="submit"
              disabled={!cartaoValido || enviando}
              className="w-full bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-amber-700 text-white text-sm font-semibold rounded py-2 transition-colors"
            >
              {enviando ? "Salvando..." : "Salvar cartão"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
