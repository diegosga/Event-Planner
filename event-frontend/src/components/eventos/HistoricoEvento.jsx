import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { StatusBadge } from "#components/eventos/StatusBadge.jsx";
import { STATUS_LABELS } from "#lib/eventoFase.js";
import { correspondeBusca } from "#lib/busca.js";
import { CampoBusca } from "./CampoBusca";

export function HistoricoEvento({ historico }) {
  const [aberto, setAberto] = useState(false);
  const registros = historico ?? [];
  const [busca, setBusca] = useState("");
  const filtrados = useMemo(
    () =>
      (historico ?? []).filter((r) =>
        correspondeBusca(busca, [
          r.observacao,
          r.usuario?.nome,
          r.criadoEm,
          STATUS_LABELS[r.statusAnterior],
          STATUS_LABELS[r.statusNovo],
        ])
      ),
    [historico, busca]
  );

  return (
    <div>
      <button
        type="button"
        onClick={() => setAberto((prev) => !prev)}
        className="cursor-pointer flex w-full items-center justify-between gap-2 text-left"
        aria-expanded={aberto}
      >
        <h2 className="text-lg font-bold text-slate-800">Histórico</h2>
        <ChevronDown
          className={`h-5 w-5 text-slate-500 transition-transform ${aberto ? "rotate-180" : ""}`}
        />
      </button>

      {aberto && (
        <div className="mt-4 space-y-3">
          {registros.length > 0 && (
            <CampoBusca
              valor={busca}
              onChange={setBusca}
              placeholder="Buscar no histórico por alteração, tarefa, pagamento, usuário ou data..."
            />
          )}
          {registros.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum registro de histórico até o momento.</p>
          ) : filtrados.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum registro encontrado para "{busca.trim()}".</p>
          ) : (
            <ul className="space-y-3">
              {filtrados.map((registro) => (
                <li
                  key={registro.id}
                  className="grid grid-cols-1 gap-3 overflow-hidden rounded-lg border border-gray-200 p-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-3">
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
                  <div className="min-w-0 space-y-0.5 text-left text-sm text-slate-600 wrap-anywhere sm:border-l sm:border-gray-200 sm:pl-4">
                    <p>
                      <span className="font-medium text-slate-700">Alterado em:</span> {registro.criadoEm}
                    </p>
                    <p>
                      <span className="font-medium text-slate-700">Alterado por:</span> {registro.usuario?.nome ?? "—"}
                    </p>
                    {registro.observacao && (
                      <div className="pt-1">
                        <p className="font-medium text-slate-700">Observações:</p>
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
