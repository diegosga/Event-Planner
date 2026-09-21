import { useEffect, useState } from "react";
import { apiFetch } from "#lib/api.js";
import { Button } from "../ui/button";

let proximoIdLocal = 1;
const novaLinha = () => ({ chave: proximoIdLocal++, descricao: "", responsavelId: "", prioridade: "5" });

// Formulário de criação do cronograma (Organizador/Administrador), na fase
// de execução, quando o evento ainda não tem um. Permite adicionar quantas
// tarefas forem necessárias antes de salvar tudo de uma vez: cria o
// Cronograma e, em seguida, uma Tarefa por linha.
export function CriarCronogramaForm({ eventoId, token, onCriado, onCancelar }) {
  const [candidatos, setCandidatos] = useState([]);
  const [linhas, setLinhas] = useState([novaLinha()]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    // Chamada real: GET /auth (lista de usuários) para montar os
    // candidatos a responsável. Idealmente restringiria aos participantes
    // já vinculados a este evento (quando existir um endpoint
    // GET /participantes-evento?eventoId=), mas por ora usamos todos os
    // usuários que não são clientes.
    apiFetch("/auth", { token })
      .then((usuarios) => setCandidatos((usuarios || []).filter((u) => u.papel !== "CLIENTE")))
      .catch(() => setCandidatos([]));
  }, [token]);

  const atualizarLinha = (chave, campo, valor) => {
    setLinhas((prev) => prev.map((l) => (l.chave === chave ? { ...l, [campo]: valor } : l)));
  };

  const adicionarLinha = () => setLinhas((prev) => [...prev, novaLinha()]);
  const removerLinha = (chave) => setLinhas((prev) => prev.filter((l) => l.chave !== chave));

  const validar = () => {
    if (linhas.length === 0) return "Adicione pelo menos uma tarefa.";
    for (const l of linhas) {
      if (!l.descricao.trim()) return "Toda tarefa precisa de uma descrição.";
      const prioridade = Number(l.prioridade);
      if (Number.isNaN(prioridade) || prioridade < 0 || prioridade > 10) {
        return "A prioridade deve ser um número entre 0 e 10.";
      }
    }
    return "";
  };

  const salvar = async () => {
    const mensagemErro = validar();
    if (mensagemErro) {
      setErro(mensagemErro);
      return;
    }
    setErro("");
    setEnviando(true);
    try {
      // Chamada real: POST /cronogramas (tabela Cronograma).
      const cronograma = await apiFetch("/cronogramas", {
        token,
        method: "POST",
        body: { eventoId },
      });

      // Chamada real: POST /tarefas — uma por linha (tabela Tarefa).
      await Promise.all(
        linhas.map((l) =>
          apiFetch("/tarefas", {
            token,
            method: "POST",
            body: {
              cronogramaId: cronograma.id,
              descricao: l.descricao.trim(),
              responsavelId: l.responsavelId ? Number(l.responsavelId) : undefined,
              prioridade: Number(l.prioridade),
              dataInicio:l.dataInicio,
              prazoFinal: l.prazoFinal,
              status: "PENDENTE",
            },
          })
        )
      );

      onCriado?.();
    } catch (err) {
      setErro(err.message || "Erro ao criar o cronograma.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="text-lg font-bold text-slate-800">Criar cronograma</h3>

      {erro && (
        <div className="bg-red-50 text-red-600 text-sm p-2 rounded-lg border border-red-200">{erro}</div>
      )}

      <div className="space-y-3">
        {linhas.map((l, idx) => (
          <div key={l.chave} className="space-y-2 rounded-lg border border-gray-200 p-3">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_100px] gap-2 items-start">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Descrição da tarefa</label>
                <textarea
                  rows={2}
                  value={l.descricao}
                  onChange={(e) => atualizarLinha(l.chave, "descricao", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm"
                  placeholder={`Ex: Tarefa ${idx + 1}`}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Responsável</label>
                <select
                  value={l.responsavelId}
                  onChange={(e) => atualizarLinha(l.chave, "responsavelId", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm"
                >
                  <option value="">Não definido</option>
                  {candidatos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} — {c.papel}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Prioridade (0-10)</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={l.prioridade}
                  onChange={(e) => atualizarLinha(l.chave, "prioridade", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Data de início</label>
                <input
                  type="date"
                  value={l.dataInicio}
                  onChange={(e) => atualizarLinha(l.chave, "dataInicio",e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Prazo final</label>
                <input
                  type="date"
                  value={l.prazoFinal}
                  onChange={(e) => atualizarLinha(l.chave, "prazoFinal",e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm"
                />
              </div>

              <button
                type="button"
                onClick={() => removerLinha(l.chave)}
                disabled={linhas.length === 1}
                className="px-3 py-2 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-40"
              >
                Remover
              </button>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={adicionarLinha}
        className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
      >
        + Adicionar tarefa
      </button>

      <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
        <Button
          type="button"
          onClick={onCancelar}
          className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
        >
          Cancelar
        </Button>
        <Button
          type="button"
          disabled={enviando}
          onClick={salvar}
          className="px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700"
        >
          {enviando ? "Salvando..." : "Salvar cronograma"}
        </Button>
      </div>
    </div>
  );
}
