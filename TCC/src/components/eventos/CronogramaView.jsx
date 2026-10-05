import { useState } from "react";
import dayjs from "dayjs";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { useCandidatosResponsavel } from "#hooks/useCandidatosResponsavel.js";
import { ComprovanteUpload } from "./ComprovanteUpload";

const COMPROVANTES_BUCKET = "Comprovantes";
// Tipo do Documento criado para os arquivos enviados nas tarefas — é por ele
// que a página de Documentos agrupa em "Evidências de tarefas".
const TIPO_EVIDENCIA_TAREFA = "Evidencia de tarefa";

const STATUS_TAREFA_LABELS = {
  PENDENTE: "Pendente",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};



// Uma tarefa "depende" do usuário logado se ele é o responsável por ela.
// Administrador acompanha o processo inteiro, então para eles
// destacamos qualquer tarefa já atribuída a alguém (não só as próprias).
function dependeDoUsuario(tarefa, role, userId) {
  if (role === "ADMINISTRADOR") return Boolean(tarefa.responsavelId);
  return tarefa.responsavelId === userId;
}

// Campos de uma tarefa (descrição, responsável, datas, prioridade,
// observação), usados tanto para editar uma tarefa existente quanto para
// criar uma nova — mesma forma dos dois lados para não duplicar layout.
function CamposTarefa({ valores, onChange, candidatos }) {
  const set = (campo) => (e) => onChange({ ...valores, [campo]: e.target.value });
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
        <label className="text-xs font-medium text-slate-600">Responsável</label>
        <select
          value={valores.responsavelId}
          onChange={set("responsavelId")}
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

// Responsáveis com cargo simbólico (Funcionário) não entram no
// sistema, então o administrador dá segmento às tarefas em nome deles.
function podeAgirNaTarefa(tarefa, role, userId, canEdit) {
  return canEdit && (tarefa.responsavelId === userId || (role === "ADMINISTRADOR" && Boolean(tarefa.responsavelId)));
}

// `alteracao` ({ status?, arquivo?, campos? }) é o que foi mudado nesta
// tarefa e ainda não foi salvo — fica no CronogramaView, que salva todas de
// uma vez. Enquanto houver `campos`, a tarefa aparece em modo de edição.
function TarefaItem({ tarefa, role, userId, token, canEdit, podeEditarCronograma, candidatos, documentos, alteracao, onAlterar, salvandoStatus, onAtualizada }) {
  const campos = alteracao?.campos;
  const editando = Boolean(campos);
  const statusSelecionado = alteracao?.status ?? tarefa.status;
  const comprovanteArquivo = alteracao?.arquivo ?? null;
  const destacada = dependeDoUsuario(tarefa, role, userId);
  const podeAgir = podeAgirNaTarefa(tarefa, role, userId, canEdit);
  // Mesma regra de visibilidade da lista de comprovantes: admin
  // veem tudo, os demais só o que eles próprios enviaram.
  const veTodosComprovantes = role === "ADMINISTRADOR";
  const comprovantes = (documentos ?? []).filter(
    (d) => d.tarefaId === tarefa.id && d.tipo === TIPO_EVIDENCIA_TAREFA && (veTodosComprovantes || d.enviadoPorId === userId)
  );

  const iniciarEdicao = () => {
    onAlterar({
      campos: {
        descricao: tarefa.descricao ?? "",
        responsavelId: tarefa.responsavelId ?? "",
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

  // Só o administrador exclui documentos (de qualquer autor) — o backend
  // valida o mesmo, aqui só decide se o botão aparece.
  const podeRemoverComprovante = () => role === "ADMINISTRADOR";

  const removerComprovante = async (doc) => {
    if (!window.confirm("Remover este comprovante?")) return;
    await apiFetch(`/documentos/${doc.id}`, { token, method: "DELETE" });
    onAtualizada?.();
  };

  // Selecionar o arquivo só guarda ele localmente — o upload de fato (e a
  // criação do Documento) só acontece no "Salvar status" do cronograma, para
  // que o comprovante vá junto da mesma ação.
  const selecionarComprovante = async (file) => {
    onAlterar({ arquivo: file });
  };

  if (editando) {
    return (
      <li className="rounded-lg border border-amber-300 bg-amber-50/40 p-4 space-y-3">
        <CamposTarefa
          valores={campos}
          onChange={(novos) => onAlterar({ campos: novos })}
          candidatos={candidatos}
        />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onAlterar({ campos: undefined })}
            disabled={salvandoStatus}
            className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
          >
            Cancelar edição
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
          <p className="text-xs text-slate-500">
            Responsável: {tarefa.responsavel ? `${tarefa.responsavel.nome} — ${tarefa.responsavel.papel}` : "Não definido"}
            {" · "}Prioridade {tarefa.prioridade}
          </p>
        </div>
        <span className="text-xs font-semibold rounded-full px-2.5 py-0.5 bg-slate-100 text-slate-600 border border-slate-200">
          {STATUS_TAREFA_LABELS[tarefa.status] ?? tarefa.status}
        </span>
      </div>

      {tarefa.observacao && (
        <p className="text-xs text-slate-600">
          <span className="font-medium">Observação:</span> {tarefa.observacao}
        </p>
      )}

      {(podeAgir || podeEditarCronograma || comprovantes.length > 0) && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {podeAgir && (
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

          {podeAgir && comprovanteArquivo && (
            <p className="text-xs text-slate-500">
              {comprovanteArquivo.name} selecionado — será enviado ao salvar o status.{" "}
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
  responsavelId: "",
  prioridade: "5",
  dataInicio: "",
  prazoFinal: "",
  observacao: "",
};

// Formulário de novas tarefas, usado pelo administrador para acrescentar
// itens ao cronograma (mesmos campos de CamposTarefa/TarefaItem). "Adicionar
// tarefa" só coloca a tarefa num array local; "Salvar tarefas" envia o array
// inteiro de uma vez (POST /tarefas/many). Sem `cronogramaId` (evento ainda
// sem cronograma), cria o Cronograma do `eventoId` antes de salvar.
export function NovaTarefaForm({ cronogramaId, eventoId, token, candidatos, onCriada, onCancelar }) {
  const [campos, setCampos] = useState(CAMPOS_TAREFA_VAZIOS);
  const [tarefas, setTarefas] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  // Guarda o cronograma criado aqui para que, se as tarefas falharem, uma nova
  // tentativa não crie um segundo cronograma.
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
        responsavelId: campos.responsavelId ? Number(campos.responsavelId) : undefined,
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

  const nomeResponsavel = (id) => {
    const c = candidatos.find((c) => c.id === id);
    return c ? `${c.nome} — ${c.papel}` : "Não definido";
  };

  return (
    <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50/40 p-4">
      {erro && (
        <div className="bg-red-50 text-red-600 text-xs p-2 rounded-lg border border-red-200">{erro}</div>
      )}
      <CamposTarefa valores={campos} onChange={setCampos} candidatos={candidatos} />
      <div className="flex justify-end">
        <button
          type="button"
          onClick={adicionar}
          disabled={enviando}
          className="px-3 py-1.5 text-xs font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 disabled:opacity-50"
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
                  Responsável: {nomeResponsavel(t.responsavelId)}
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
          className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={salvar}
          disabled={enviando || tarefas.length === 0}
          className="px-3 py-1.5 text-xs font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-50"
        >
          {enviando ? "Salvando..." : `Salvar tarefas${tarefas.length ? ` (${tarefas.length})` : ""}`}
        </button>
      </div>
    </div>
  );
}

// Visualização do cronograma do evento (Cronograma + Tarefa[] no schema —
// não existe uma tabela de "etapas" separada, então cada Tarefa é
// apresentada como um item da lista, na ordem em que foi criada).
//
// `canEdit` controla se o responsável pode dar progresso na própria tarefa
// (só faz sentido durante EM_EXECUCAO). `podeEditarCronograma` controla se o
// administrador pode editar a estrutura do cronograma (editar,
// remover e adicionar tarefas) — liberado em qualquer fase de execução
// (CONTRATADO, EM_PLANEJAMENTO, EM_EXECUCAO), já que planejar/ajustar o
// cronograma não deveria esperar o evento estar em execução.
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
  const candidatos = useCandidatosResponsavel(token, podeEditarCronograma);
  const [adicionando, setAdicionando] = useState(false);
  // { [tarefaId]: { status?, arquivo?, campos? } } — alterações ainda não salvas.
  const [alteracoes, setAlteracoes] = useState({});
  const [salvandoStatus, setSalvandoStatus] = useState(false);
  const [erroStatus, setErroStatus] = useState("");

  if (!cronograma) return null;
  const tarefas = cronograma.tarefas ?? [];
  const mostrarSalvar = podeEditarCronograma || tarefas.some((t) => podeAgirNaTarefa(t, role, userId, canEdit));

  const alterarTarefa = (tarefaId, mudanca) => {
    setAlteracoes((atuais) => ({ ...atuais, [tarefaId]: { ...atuais[tarefaId], ...mudanca } }));
  };

  const statusMudou = (t) => alteracoes[t.id]?.status && alteracoes[t.id].status !== t.status;
  const tarefasAlteradas = tarefas.filter((t) => statusMudou(t) || alteracoes[t.id]?.campos);
  const comArquivo = tarefas.filter((t) => alteracoes[t.id]?.arquivo);
  const temAlteracoes = tarefasAlteradas.length > 0 || comArquivo.length > 0;

  const salvarStatus = async () => {
    if (!temAlteracoes) return;
    for (const t of tarefasAlteradas) {
      const campos = alteracoes[t.id].campos;
      if (!campos) continue;
      if (!campos.descricao.trim()) {
        setErroStatus("Toda tarefa precisa de uma descrição.");
        return;
      }
      const prioridade = Number(campos.prioridade);
      if (Number.isNaN(prioridade) || prioridade < 0 || prioridade > 10) {
        setErroStatus(`A prioridade de "${campos.descricao}" deve ser um número entre 0 e 10.`);
        return;
      }
    }
    setSalvandoStatus(true);
    setErroStatus("");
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
                  responsavelId: campos.responsavelId ? Number(campos.responsavelId) : undefined,
                  dataInicio: campos.dataInicio || undefined,
                  prazoFinal: campos.prazoFinal || undefined,
                  prioridade: Number(campos.prioridade),
                  observacao: campos.observacao || undefined,
                }
              : {
                  descricao: t.descricao,
                  responsavelId: t.responsavelId,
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

      setAlteracoes({});
      onTarefaAtualizada?.();
    } catch (err) {
      setErroStatus(err.message || "Erro ao salvar o status das tarefas.");
    } finally {
      setSalvandoStatus(false);
    }
  };

  return (
    <div className="space-y-3">
      {tarefas.length === 0 ? (
        <p className="text-sm text-gray-500">Nenhuma tarefa cadastrada neste cronograma.</p>
      ) : (
        <ul className="space-y-2">
          {tarefas.map((t) => (
            <TarefaItem
              key={t.id}
              tarefa={t}
              role={role}
              userId={userId}
              token={token}
              canEdit={canEdit}
              podeEditarCronograma={podeEditarCronograma}
              candidatos={candidatos}
              documentos={documentos}
              alteracao={alteracoes[t.id]}
              onAlterar={(mudanca) => alterarTarefa(t.id, mudanca)}
              salvandoStatus={salvandoStatus}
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
            candidatos={candidatos}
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
            className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            + Adicionar tarefa
          </button>
        ))}

      {mostrarSalvar && (
        <div className="space-y-2 border-t border-gray-200 pt-3">
          {erroStatus && (
            <div className="bg-red-50 text-red-600 text-xs p-2 rounded-lg border border-red-200">{erroStatus}</div>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={salvarStatus}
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
