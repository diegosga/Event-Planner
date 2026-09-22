import { useMemo } from "react";

// Lista de comprovantes (Documento) já enviados para o evento.
// Organizador/Administrador auditam o processo inteiro e veem os
// comprovantes de todos os participantes, agrupados por tarefa, com o
// nome de quem enviou cada um. Cliente/Fornecedor/Funcionário só veem os
// próprios comprovantes.
export function ComprovantesList({ documentos, role, userId }) {
  const veTodos = role === "ORGANIZADOR" || role === "ADMINISTRADOR";
  const visiveis = useMemo(
    () => (veTodos ? documentos : documentos.filter((d) => d.enviadoPorId === userId)),
    [documentos, veTodos, userId]
  );
  const agrupadosPorTarefa = useMemo(() => {
    const grupos = new Map();
    for (const d of visiveis) {
      const chave = d.tarefaId ?? "sem-tarefa";
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(d);
    }
    return grupos;
  }, [visiveis]);

  if (visiveis.length === 0) {
    return <p className="text-sm text-gray-500">Nenhum comprovante enviado até o momento.</p>;
  }

  if (!veTodos) {
    return (
      <ul className="space-y-2">
        {visiveis.map((d) => (
          <li key={d.id} className="flex items-center justify-between rounded-lg border border-gray-200 p-3 text-sm">
            <span className="font-medium text-slate-700">{d.nomeArquivo}</span>
            <a href={d.url} target="_blank" rel="noreferrer" className="text-amber-700 underline text-xs">
              Ver
            </a>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-4">
      {[...agrupadosPorTarefa.entries()].map(([chave, docs]) => (
        <div key={chave} className="rounded-lg border border-gray-200 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
            {chave === "sem-tarefa" ? "Sem tarefa associada" : `Tarefa #${chave}`}
          </p>
          <ul className="space-y-2">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between text-sm">
                <span>
                  <span className="font-medium text-slate-700">{d.nomeArquivo}</span>
                  <span className="text-slate-500"> — enviado por {d.enviadoPor?.nome ?? "—"}</span>
                </span>
                <a href={d.url} target="_blank" rel="noreferrer" className="text-amber-700 underline text-xs">
                  Ver
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
