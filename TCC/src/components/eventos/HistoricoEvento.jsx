import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { StatusBadge } from "#components/eventos/StatusBadge.jsx";

// Linha do tempo do evento: cada mudança de status (RASCUNHO -> CONTRATADO
// -> ... ) fica registrada no HistoricoEvento do backend. Reaproveita o
// StatusBadge para mostrar o status anterior e o novo com o mesmo estilo
// usado no restante da tela de detalhe.
export function HistoricoEvento({ historico }) {
  const [aberto, setAberto] = useState(false);
  const registros = historico ?? [];

  return (
    <div>
      <button
        type="button"
        onClick={() => setAberto((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left"
        aria-expanded={aberto}
      >
        <h2 className="text-lg font-bold text-slate-800">Histórico</h2>
        <ChevronDown
          className={`h-5 w-5 text-slate-500 transition-transform ${aberto ? "rotate-180" : ""}`}
        />
      </button>

      {aberto && (
        <div className="mt-4">
          {registros.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum registro de histórico até o momento.</p>
          ) : (
            <ul className="space-y-3">
              {registros.map((registro) => (
                <li
                  key={registro.id}
                  className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    {registro.statusAnterior && (
                      <>
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-[11px] uppercase tracking-wide text-slate-400">
                            Status anterior
                          </span>
                          <StatusBadge status={registro.statusAnterior} />
                        </div>
                        <span className="text-slate-400">→</span>
                      </>
                    )}
                    <div className="flex flex-col items-start gap-1">
                      <span className="text-[11px] uppercase tracking-wide text-slate-400">
                        Status atual
                      </span>
                      <StatusBadge status={registro.statusNovo} />
                    </div>
                  </div>
                  <div className="text-xs text-slate-500 sm:text-right">
                    <p>Alterado em: {registro.criadoEm}</p>
                    <p>Alterado por: {registro.usuario?.nome ?? "—"}</p>
                    {registro.observacao && (
                    <div className="w-full text-xs text-slate-600 sm:basis-full">
                      <p>Observações:</p>
                      {registro.observacao.split(";").map((parte, index) => (
                        <p key={index}>{parte.trim()}</p>
                      ))}
                    </div>
                  )}
                  </div>
                  
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
