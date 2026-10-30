import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { ComprovanteUpload } from "./ComprovanteUpload";
import { CampoBusca } from "./CampoBusca";
import { correspondeBusca } from "#lib/busca.js";
import { cargoOuPermissao } from "#lib/permissoes.js";

const COMPROVANTES_BUCKET = "Comprovantes";
const TIPO_EVIDENCIA_TAREFA = "Evidencia de tarefa";

const STATUS_TAREFA_LABELS = {
  PENDENTE: "Pendente",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};



export async function buscarFuncionarios(token) {
  try {
    return (await apiFetch("/auth/colaboradores", { token })) || [];
  } catch {
    return [];
  }
}

const idsResponsaveis = (tarefa) => (tarefa.responsaveis ?? []).map((r) => r.id);

// Responsáveis atuais e os excluídos do sistema que ficaram registrados na tarefa concluída
const nomesResponsaveisTarefa = (tarefa) => [
  ...(tarefa.responsaveis ?? []).map((r) => `${r.nome} — ${cargoOuPermissao(r)}`),
  ...(tarefa.responsaveisExcluidos ?? []).map((nome) => `${nome} (ex funcionário)`),
];

const dataBr = (data) => (data && data.includes("-") ? data.split("-").reverse().join("/") : data);

function valoresBuscaveisTarefa(t) {
  return [
    t.descricao,
    ...(t.responsaveis ?? []).flatMap((r) => [r.nome, cargoOuPermissao(r)]),
    ...(t.responsaveisExcluidos ?? []),
    STATUS_TAREFA_LABELS[t.status] ?? t.status,
    `Prioridade ${t.prioridade}`,
    t.observacao,
    t.dataInicio,
    dataBr(t.dataInicio),
    t.prazoFinal,
    dataBr(t.prazoFinal),
  ];
}

function dependeDoUsuario(tarefa, role, userId) {
  const ids = idsResponsaveis(tarefa);
  if (role === "ADMINISTRADOR") return ids.length > 0;
  return ids.includes(userId);
}

function CamposTarefa({ valores, onChange, funcionarios }) {
  const [selecionado, setSelecionado] = useState("");
  const set = (campo) => (e) => onChange({ ...valores, [campo]: e.target.value });
  const responsaveis = funcionarios.filter((f) => valores.responsavelIds.includes(f.id));
  const disponiveis = funcionarios.filter((f) => !valores.responsavelIds.includes(f.id));
  const adicionarResponsavel = () => {
    if (!selecionado) return;
    onChange({ ...valores, responsavelIds: [...valores.responsavelIds, Number(selecionado)] });
    setSelecionado("");
  };
  const removerResponsavel = (id) =>
    onChange({ ...valores, responsavelIds: valores.responsavelIds.filter((r) => r !== id) });
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div className="space-y-1 sm:col-span-2">
        <label className="text-xs font-medium text-slate-600">Descrição</label>
        <textarea
          rows={2}
          value={valores.descricao}
          onChange={set("descricao")}
          className="w-full rounded-lg border border-gray-300 p-2 text-sm"
        />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-600">Responsáveis</label>
        <div className="flex gap-2">
          <select
            value={selecionado}
            onChange={(e) => setSelecionado(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white p-2 text-sm"
          >
            <option value="">
              {disponiveis.length === 0 ? "Nenhum funcionário disponível" : "Selecione um funcionário"}
            </option>
            {disponiveis.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome} — {cargoOuPermissao(f)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={adicionarResponsavel}
            disabled={!selecionado}
            className="shrink-0 cursor-pointer px-3 py-1.5 text-xs font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 disabled:opacity-50"
          >
            Adicionar
          </button>
        </div>
        {responsaveis.length > 0 && (
          <ul className="space-y-1">
            {responsaveis.map((f) => (
              <li
                key={f.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-2 py-1 text-sm"
              >
                <span>
                  {f.nome} — {cargoOuPermissao(f)}
                </span>
                <button
                  type="button"
                  onClick={() => removerResponsavel(f.id)}
                  className="cursor-pointer px-2 py-0.5 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50"
                >
                  Remover
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-600">Prioridade (0-10)</label>
        <input
          type="number"
          min="0"
          max="10"
          value={valores.prioridade}
          onChange={set("prioridade")}
          className="w-full rounded-lg border border-gray-300 p-2 text-sm"
        />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-600">Início</label>
        <input
          type="date"
          value={valores.dataInicio}
          onChange={set("dataInicio")}
          className="w-full rounded-lg border border-gray-300 p-2 text-sm"
        />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-600">Prazo final</label>
        <input
          type="date"
          value={valores.prazoFinal}
          onChange={set("prazoFinal")}
          className="w-full rounded-lg border border-gray-300 p-2 text-sm"
        />
      </div>
      <div className="space-y-1 sm:col-span-2">
        <label className="text-xs font-medium text-slate-600">Observação</label>
        <input
          type="text"
          value={valores.observacao}
          onChange={set("observacao")}
          className="w-full rounded-lg border border-gray-300 p-2 text-sm"
        />
      </div>
    </div>
  );
}

function podeAgirNaTarefa(tarefa, role, userId, canEdit) {
  const ids = idsResponsaveis(tarefa);
  return canEdit && (ids.includes(userId) || (role === "ADMINISTRADOR" && ids.length > 0));
}

function TarefaItem({ tarefa, role, userId, token, canEdit, podeEditarCronograma, funcionarios, documentos, alteracao, onAlterar, salvandoStatus, temAlteracao, onSalvar, erro, onAtualizada }) {
  const campos = alteracao?.campos;
  const editando = Boolean(campos);
  const statusSelecionado = alteracao?.status ?? tarefa.status;
  const comprovanteArquivo = alteracao?.arquivo ?? null;
  const destacada = dependeDoUsuario(tarefa, role, userId);
  const nomesResponsaveis = nomesResponsaveisTarefa(tarefa);
  const podeAgir = podeAgirNaTarefa(tarefa, role, userId, canEdit);
  // Só o administrador muda o status; o responsável pode apenas anexar o arquivo da tarefa.
  const podeMudarStatus = podeAgir && role === "ADMINISTRADOR";
  const veTodosComprovantes = role === "ADMINISTRADOR";
  const comprovantes = (documentos ?? []).filter(
    (d) => d.tarefaId === tarefa.id && d.tipo === TIPO_EVIDENCIA_TAREFA && (veTodosComprovantes || d.enviadoPorId === userId)
  );

  const iniciarEdicao = () => {
    onAlterar({
      campos: {
        descricao: tarefa.descricao ?? "",
        responsavelIds: idsResponsaveis(tarefa),
        prioridade: String(tarefa.prioridade ?? "5"),
        dataInicio: tarefa.dataInicio ?? "",
        prazoFinal: tarefa.prazoFinal ?? "",
        observacao: tarefa.observacao ?? "",
      },
    });
  };

  const removerTarefa = async () => {
    if (!window.confirm("Remover esta tarefa do cronograma?")) return;
    await apiFetch(`/tarefas/${tarefa.id}`, { token, method: "DELETE" });
    onAtualizada?.();
  };

  const podeRemoverComprovante = () => role === "ADMINISTRADOR";

  const removerComprovante = async (doc) => {
    if (!window.confirm("Remover este comprovante?")) return;
    await apiFetch(`/documentos/${doc.id}`, { token, method: "DELETE" });
    onAtualizada?.();
  };

  const selecionarComprovante = async (file) => {
    onAlterar({ arquivo: file });
  };

  if (editando) {
    return (
      <li className="rounded-lg border border-amber-300 bg-amber-50/40 p-4 space-y-3">
        <CamposTarefa
          valores={campos}
          onChange={(novos) => onAlterar({ campos: novos })}
          funcionarios={funcionarios}
        />
        {erro && (
          <div className="bg-red-50 text-red-600 text-xs p-2 rounded-lg border border-red-200">{erro}</div>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onAlterar({ campos: undefined })}
            disabled={salvandoStatus}
            className="cursor-pointer px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
          >
            Cancelar edição
          </button>
          <button
            type="button"
            onClick={onSalvar}
            disabled={salvandoStatus || !temAlteracao}
            className="cursor-pointer px-3 py-1.5 text-xs font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 transition-colors disabled:opacity-50"
          >
            {salvandoStatus ? "Salvando..." : "Atualizar"}
          </button>
        </div>
      </li>
    );
  }

  return (
    <li
      className={`rounded-lg border p-4 space-y-2 ${
        destacada ? "border-amber-400 bg-amber-50/60" : "border-gray-200 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium text-slate-800">{tarefa.descricao}</p>
          <p className="text-sm text-slate-500">
            Responsáveis:{" "}
            {nomesResponsaveis.length === 0
              ? "Não definido"
              : nomesResponsaveis.map((nome, i, nomes) => (
                  <span key={i}>
                    {nome}
                    {i < nomes.length - 1 && (
                      <>
                        ,<br />
                      </>
                    )}
                  </span>
                ))}
            {" · "}Prioridade {tarefa.prioridade}
          </p>
        </div>
        <span className="text-xs font-semibold rounded-full px-2.5 py-0.5 bg-slate-100 text-slate-600 border border-slate-200">
          {STATUS_TAREFA_LABELS[tarefa.status] ?? tarefa.status}
        </span>
      </div>

      {tarefa.observacao && (
        <p className="text-sm text-slate-600">
          <span className="font-medium">Observação:</span> {tarefa.observacao}
        </p>
      )}

      {(podeAgir || podeEditarCronograma || comprovantes.length > 0) && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {podeMudarStatus && (
              <select
                value={statusSelecionado}
                onChange={(e) => onAlterar({ status: e.target.value })}
                disabled={salvandoStatus}
                className="rounded-lg border border-gray-300 p-3 text-xs disabled:opacity-50"
              >
                {Object.entries(STATUS_TAREFA_LABELS).map(([valor, label]) => (
                  <option key={valor} value={valor}>
                    {label}
                  </option>
                ))}
              </select>
            )}
            {podeAgir && (
              <ComprovanteUpload label="Enviar arquivo" onUpload={selecionarComprovante}
              textSets="text-xs font-medium text-gray-800"
              className="shrink-0 bg-white border border-gray-600 py-1 px-2 rounded-lg transition-colors hover:bg-gray-100" />
            )}
            {podeEditarCronograma && (
              <>
                <button
                  type="button"
                  onClick={iniciarEdicao}
                  className="px-2 py-1.5 cursor-pointer text-base font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={removerTarefa}
                  className="px-2 py-1.5 cursor-pointer text-base font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                >
                  Remover
                </button>
              </>
            )}
            
          </div>

          {erro && (
            <div className="bg-red-50 text-red-600 text-xs p-2 rounded-lg border border-red-200">{erro}</div>
          )}

          {podeAgir && comprovanteArquivo && (
            <p className="text-xs text-slate-500">
              {comprovanteArquivo.name} selecionado — será enviado ao salvar.{" "}
              <button
                type="button"
                onClick={() => onAlterar({ arquivo: null })}
                className="text-red-600 underline cursor-pointer"
              >
                remover
              </button>
            </p>
          )}

          {comprovantes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {comprovantes.map((doc) => (
                <span key={doc.id} className="inline-flex items-center gap-1">
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors"
                  >
                    Ver arquivo{comprovantes.length > 1 ? ` — ${doc.nomeArquivo}` : ""}
                  </a>
                  {podeRemoverComprovante(doc) && (
                    <button
                      type="button"
                      onClick={() => removerComprovante(doc)}
                      className="px-2 py-1.5 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg cursor-pointer hover:bg-red-50 transition-colors"
                    >
                      Remover
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

const CAMPOS_TAREFA_VAZIOS = {
  descricao: "",
  responsavelIds: [],
  prioridade: "5",
  dataInicio: "",
  prazoFinal: "",
  observacao: "",
};

export function NovaTarefaForm({ cronogramaId, eventoId, token, funcionarios, onCriada, onCancelar }) {
  const [campos, setCampos] = useState(CAMPOS_TAREFA_VAZIOS);
  const [tarefas, setTarefas] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [cronogramaCriadoId, setCronogramaCriadoId] = useState(null);

  const adicionar = () => {
    if (!campos.descricao.trim()) {
      setErro("Toda tarefa precisa de uma descrição.");
      return;
    }
    const prioridade = Number(campos.prioridade);
    if (Number.isNaN(prioridade) || prioridade < 0 || prioridade > 10) {
      setErro("A prioridade deve ser um número entre 0 e 10.");
      return;
    }
    setTarefas((atuais) => [
      ...atuais,
      {
        descricao: campos.descricao.trim(),
        responsavelIds: campos.responsavelIds,
        dataInicio: campos.dataInicio || undefined,
        prazoFinal: campos.prazoFinal || undefined,
        prioridade,
        observacao: campos.observacao || undefined,
        status: "PENDENTE",
      },
    ]);
    setCampos(CAMPOS_TAREFA_VAZIOS);
    setErro("");
  };

  const removerDaLista = (indice) => {
    setTarefas((atuais) => atuais.filter((_, i) => i !== indice));
  };

  const salvar = async () => {
    if (tarefas.length === 0) return;
    setEnviando(true);
    try {
      let idCronograma = cronogramaId ?? cronogramaCriadoId;
      if (!idCronograma) {
        const cronograma = await apiFetch("/cronogramas", {
          token,
          method: "POST",
          body: { eventoId },
        });
        idCronograma = cronograma.id;
        setCronogramaCriadoId(idCronograma);
      }
      await apiFetch("/tarefas/many", {
        token,
        method: "POST",
        body: tarefas.map((t) => ({ ...t, cronogramaId: idCronograma })),
      });
      setTarefas([]);
      onCriada?.();
    } catch (err) {
      setErro(err.message || "Erro ao salvar as tarefas.");
    } finally {
      setEnviando(false);
    }
  };

  const nomesResponsaveis = (ids) => {
    const nomes = funcionarios.filter((c) => ids.includes(c.id)).map((c) => `${c.nome} — ${cargoOuPermissao(c)}`);
    return nomes.length > 0 ? nomes.join(", ") : "Não definido";
  };

  return (
    <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50/40 p-4">
      {erro && (
        <div className="bg-red-50 text-red-600 text-xs p-2 rounded-lg border border-red-200">{erro}</div>
      )}
      <CamposTarefa valores={campos} onChange={setCampos} funcionarios={funcionarios} />
      <div className="flex justify-end">
        <button
          type="button"
          onClick={adicionar}
          disabled={enviando}
          className="cursor-pointer px-3 py-1.5 text-xs font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 disabled:opacity-50"
        >
          + Adicionar tarefa
        </button>
      </div>

      {tarefas.length > 0 && (
        <ul className="space-y-2">
          {tarefas.map((t, i) => (
            <li
              key={i}
              className="flex items-start justify-between gap-2 rounded-lg border border-gray-200 bg-white p-3"
            >
              <div>
                <p className="text-sm font-medium text-slate-800">{t.descricao}</p>
                <p className="text-xs text-slate-500">
                  Responsáveis: {nomesResponsaveis(t.responsavelIds)}
                  {" · "}Prioridade {t.prioridade}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removerDaLista(i)}
                disabled={enviando}
                className="px-2 py-1 text-xs font-medium text-red-600 bg-white border cursor-pointer border-red-200 rounded-lg hover:bg-red-50"
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-end gap-2 border-t border-amber-200 pt-3">
        <button
          type="button"
          onClick={onCancelar}
          disabled={enviando}
          className="cursor-pointer px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={salvar}
          disabled={enviando || tarefas.length === 0}
          className="cursor-pointer px-3 py-1.5 text-xs font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-50"
        >
          {enviando ? "Salvando..." : `Salvar tarefas${tarefas.length ? ` (${tarefas.length})` : ""}`}
        </button>
      </div>
    </div>
  );
}

export function CronogramaView({
  cronograma,
  role,
  userId,
  token,
  eventoId,
  canEdit,
  podeEditarCronograma,
  documentos,
  onTarefaAtualizada,
}) {
  const [funcionarios, setFuncionarios] = useState([]);
  const [adicionando, setAdicionando] = useState(false);
  const [alteracoes, setAlteracoes] = useState({});
  const [salvandoStatus, setSalvandoStatus] = useState(false);
  // tarefaId null = erro do botão "Salvar status" geral
  const [erroStatus, setErroStatus] = useState({ tarefaId: null, mensagem: "" });
  const [busca, setBusca] = useState("");

  useEffect(() => {
    if (!podeEditarCronograma) return;
    buscarFuncionarios(token).then(setFuncionarios);
  }, [podeEditarCronograma, token]);

  if (!cronograma) return null;
  const tarefas = cronograma.tarefas ?? [];
  const tarefasFiltradas = tarefas.filter((t) => correspondeBusca(busca, valoresBuscaveisTarefa(t)));
  const mostrarSalvar = podeEditarCronograma || tarefas.some((t) => podeAgirNaTarefa(t, role, userId, canEdit));

  const alterarTarefa = (tarefaId, mudanca) => {
    setAlteracoes((atuais) => ({ ...atuais, [tarefaId]: { ...atuais[tarefaId], ...mudanca } }));
  };

  const statusMudou = (t) => alteracoes[t.id]?.status && alteracoes[t.id].status !== t.status;
  const foiAlterada = (t) => statusMudou(t) || Boolean(alteracoes[t.id]?.campos);
  const temArquivo = (t) => Boolean(alteracoes[t.id]?.arquivo);
  const temAlteracoes = tarefas.some((t) => foiAlterada(t) || temArquivo(t));

  // Salva as alterações das tarefas informadas (uma só pelo botão da tarefa, ou todas pelo "Salvar status")
  const salvarAlteracoes = async (alvo, tarefaId = null) => {
    const tarefasAlteradas = alvo.filter(foiAlterada);
    const comArquivo = alvo.filter(temArquivo);
    if (tarefasAlteradas.length === 0 && comArquivo.length === 0) return;
    const falhar = (mensagem) => setErroStatus({ tarefaId, mensagem });
    for (const t of tarefasAlteradas) {
      const campos = alteracoes[t.id].campos;
      if (!campos) continue;
      if (!campos.descricao.trim()) {
        falhar("Toda tarefa precisa de uma descrição.");
        return;
      }
      const prioridade = Number(campos.prioridade);
      if (Number.isNaN(prioridade) || prioridade < 0 || prioridade > 10) {
        falhar(`A prioridade de "${campos.descricao}" deve ser um número entre 0 e 10.`);
        return;
      }
    }
    setSalvandoStatus(true);
    setErroStatus({ tarefaId: null, mensagem: "" });
    try {
      if (tarefasAlteradas.length > 0) {
        await apiFetch("/tarefas/many", {
          token,
          method: "PUT",
          body: tarefasAlteradas.map((t) => {
            const { status = t.status, campos } = alteracoes[t.id];
            const editados = campos
              ? {
                  descricao: campos.descricao.trim(),
                  responsavelIds: campos.responsavelIds,
                  dataInicio: campos.dataInicio || undefined,
                  prazoFinal: campos.prazoFinal || undefined,
                  prioridade: Number(campos.prioridade),
                  observacao: campos.observacao || undefined,
                }
              : {
                  descricao: t.descricao,
                  responsavelIds: idsResponsaveis(t),
                  dataInicio: t.dataInicio,
                  prazoFinal: t.prazoFinal,
                  prioridade: t.prioridade,
                  observacao: t.observacao,
                };
            return {
              id: t.id,
              cronogramaId: t.cronogramaId,
              ...editados,
              evidenciaUrl: t.evidenciaUrl,
              status,
              concluidaEm:
                status === "CONCLUIDA" && status !== t.status ? dayjs().format("DD/MM/YYYY HH:mm:ss") : t.concluidaEm,
            };
          }),
        });
      }

      for (const t of comArquivo) {
        const arquivo = alteracoes[t.id].arquivo;
        const url = await uploadArquivoPublico({
          token,
          bucket: COMPROVANTES_BUCKET,
          pasta: `comprovantes-tarefa/${eventoId}`,
          arquivo,
        });
        await apiFetch("/documentos", {
          token,
          method: "POST",
          body: {
            eventoId,
            tarefaId: t.id,
            enviadoPorId: userId,
            nomeArquivo: arquivo.name,
            tipo: TIPO_EVIDENCIA_TAREFA,
            url,
            visibilidade: ["EQUIPE"],
          },
        });
      }

      setAlteracoes((atuais) => {
        const restantes = { ...atuais };
        for (const t of alvo) delete restantes[t.id];
        return restantes;
      });
      onTarefaAtualizada?.();
    } catch (err) {
      falhar(err.message || "Erro ao salvar o status das tarefas.");
    } finally {
      setSalvandoStatus(false);
    }
  };

  return (
    <div className="space-y-3">
      {tarefas.length > 0 && (
        <CampoBusca
          valor={busca}
          onChange={setBusca}
          placeholder="Buscar tarefa por descrição, responsável, status, prioridade, prazo ou observação..."
        />
      )}
      {tarefas.length === 0 ? (
        <p className="text-sm text-gray-500">Nenhuma tarefa cadastrada neste cronograma.</p>
      ) : tarefasFiltradas.length === 0 ? (
        <p className="text-sm text-gray-500">Nenhuma tarefa encontrada para "{busca.trim()}".</p>
      ) : (
        <ul className="space-y-2">
          {tarefasFiltradas.map((t) => (
            <TarefaItem
              key={t.id}
              tarefa={t}
              role={role}
              userId={userId}
              token={token}
              canEdit={canEdit}
              podeEditarCronograma={podeEditarCronograma}
              funcionarios={funcionarios}
              documentos={documentos}
              alteracao={alteracoes[t.id]}
              onAlterar={(mudanca) => alterarTarefa(t.id, mudanca)}
              salvandoStatus={salvandoStatus}
              temAlteracao={foiAlterada(t) || temArquivo(t)}
              onSalvar={() => salvarAlteracoes([t], t.id)}
              erro={erroStatus.tarefaId === t.id ? erroStatus.mensagem : ""}
              onAtualizada={onTarefaAtualizada}
            />
          ))}
        </ul>
      )}

      {podeEditarCronograma &&
        (adicionando ? (
          <NovaTarefaForm
            cronogramaId={cronograma.id}
            token={token}
            funcionarios={funcionarios}
            onCancelar={() => setAdicionando(false)}
            onCriada={() => {
              setAdicionando(false);
              onTarefaAtualizada?.();
            }}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdicionando(true)}
            className="cursor-pointer px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            + Adicionar tarefa
          </button>
        ))}

      {mostrarSalvar && (
        <div className="space-y-2 border-t border-gray-200 pt-3">
          {erroStatus.tarefaId === null && erroStatus.mensagem && (
            <div className="bg-red-50 text-red-600 text-xs p-2 rounded-lg border border-red-200">{erroStatus.mensagem}</div>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => salvarAlteracoes(tarefas)}
              disabled={salvandoStatus || !temAlteracoes}
              className="px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {salvandoStatus ? "Salvando..." : "Salvar status"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
