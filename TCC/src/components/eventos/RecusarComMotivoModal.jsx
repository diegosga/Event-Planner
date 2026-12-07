import { useState } from "react";

// Botão que abre uma janela pedindo o motivo antes de recusar algo (comprovante de pagamento ou prorrogação).
// `onConfirmar(motivo)` faz a chamada à API; se ela lançar erro, a mensagem aparece na própria janela.
export function RecusarComMotivoModal({
  rotulo,
  titulo,
  descricao,
  placeholder = "Explique ao cliente o motivo...",
  rotuloEnvio = "Recusar",
  onConfirmar,
}) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const fechar = () => {
    if (enviando) return;
    setAberto(false);
    setMotivo("");
    setErro("");
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (motivo.trim().length < 3) {
      setErro("Informe o motivo (de 3 a 500 letras).");
      return;
    }
    setErro("");
    setEnviando(true);
    try {
      await onConfirmar(motivo.trim());
      setAberto(false);
      setMotivo("");
    } catch (err) {
      setErro(err.message || "Não foi possível concluir a recusa.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="block w-full text-center text-red-600 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-red-200 text-sm cursor-pointer whitespace-nowrap hover:bg-red-50 transition-colors"
      >
        {rotulo}
      </button>

      {aberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={fechar}>
          <form
            onSubmit={enviar}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4 text-left whitespace-normal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">{titulo}</h3>
              <button
                type="button"
                onClick={fechar}
                className="cursor-pointer text-slate-400 hover:text-slate-600"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            {descricao && <p className="text-sm text-slate-600">{descricao}</p>}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Motivo</label>
              <textarea
                rows={3}
                maxLength={500}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder={placeholder}
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {erro && (
              <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">{erro}</div>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="cursor-pointer w-full bg-red-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-red-700 text-white text-sm font-semibold rounded py-2 transition-colors"
            >
              {enviando ? "Enviando..." : rotuloEnvio}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
