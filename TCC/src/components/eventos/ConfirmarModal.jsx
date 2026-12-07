import { useEffect } from "react";

// Janela de confirmação com os botões "Não" e "Sim" (no lugar do window.confirm, que mostra "Cancelar" e "OK").
export function ConfirmarModal({ aberto, titulo, mensagem, onSim, onNao, ocupado = false }) {
  useEffect(() => {
    if (!aberto) return undefined;
    const aoTeclar = (e) => {
      if (e.key === "Escape" && !ocupado) onNao?.();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto, ocupado, onNao]);

  if (!aberto) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={() => !ocupado && onNao?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4 text-left whitespace-normal"
        onClick={(e) => e.stopPropagation()}
      >
        {titulo && <h3 className="text-lg font-bold text-slate-800">{titulo}</h3>}
        <p className="text-sm text-slate-600">{mensagem}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onNao}
            disabled={ocupado}
            className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Não
          </button>
          <button
            type="button"
            onClick={onSim}
            disabled={ocupado}
            className="cursor-pointer rounded-lg bg-amber-600 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Sim
          </button>
        </div>
      </div>
    </div>
  );
}
