import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { ComprovanteUpload } from "./ComprovanteUpload";

const COMPROVANTES_BUCKET = "Contrato";

const STATUS_TAREFA_LABELS = {
  PENDENTE: "Pendente",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

const PROXIMO_STATUS = {
  PENDENTE: "EM_ANDAMENTO",
  EM_ANDAMENTO: "CONCLUIDA",
};

const VISIBILIDADE_POR_PAPEL = {
  CLIENTE: "CLIENTE",
  FORNECEDOR: "FORNECEDOR",
  ORGANIZADOR: "EQUIPE",
  ADMINISTRADOR: "EQUIPE",
  TECNICO: "EQUIPE",
};

// Uma tarefa "depende" do usuário logado se ele é o responsável por ela.
// Organizador/Administrador acompanham o processo inteiro, então para eles
// destacamos qualquer tarefa já atribuída a alguém (não só as próprias).
function dependeDoUsuario(tarefa, role, userId) {
  if (role === "ORGANIZADOR" || role === "ADMINISTRADOR") return Boolean(tarefa.responsavelId);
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

function TarefaItem({ tarefa, role, userId, token, eventoId, canEdit, podeEditarCronograma, candidatos, onAtualizada }) {
  const [enviando, setEnviando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [erroEdicao, setErroEdicao] = useState("");
  const [campos, setCampos] = useState(null);
  const destacada = dependeDoUsuario(tarefa, role, userId);
  const podeAgir = canEdit && tarefa.responsavelId === userId;
  const proximoStatus = PROXIMO_STATUS[tarefa.status];

  const iniciarEdicao = () => {
    setCampos({
      descricao: tarefa.descricao ?? "",
      responsavelId: tarefa.responsavelId ?? "",
      prioridade: String(tarefa.prioridade ?? "5"),
      dataInicio: tarefa.dataInicio ?? "",
      prazoFinal: tarefa.prazoFinal ?? "",
      observacao: tarefa.observacao ?? "",
    });
    setErroEdicao("");
    setEditando(true);
  };

  const salvarEdicao = async () => {
    if (!campos.descricao.trim()) {
      setErroEdicao("Toda tarefa precisa de uma descrição.");
      return;
    }
    const prioridade = Number(campos.prioridade);
    if (Number.isNaN(prioridade) || prioridade < 0 || prioridade > 10) {
      setErroEdicao("A prioridade deve ser um número entre 0 e 10.");
      return;
    }
    setSalvandoEdicao(true);
    try {
      const atualizada = await apiFetch(`/tarefas/${tarefa.id}`, {
        token,
        method: "PUT",
        body: {
          cronogramaId: tarefa.cronogramaId,
          descricao: campos.descricao.trim(),
          responsavelId: campos.responsavelId ? Number(campos.responsavelId) : undefined,
          dataInicio: campos.dataInicio || undefined,
          prazoFinal: campos.prazoFinal || undefined,
          prioridade,
          observacao: campos.observacao || undefined,
          status: tarefa.status,
          evidenciaUrl: tarefa.evidenciaUrl,
          concluidaEm: tarefa.concluidaEm,
        },
      });
      onAtualizada?.(atualizada);
      setEditando(false);
    } catch (err) {
      setErroEdicao(err.message || "Erro ao salvar a tarefa.");
    } finally {
      setSalvandoEdicao(false);
    }
  };

  const removerTarefa = async () => {
    if (!window.confirm("Remover esta tarefa do cronograma?")) return;
    await apiFetch(`/tarefas/${tarefa.id}`, { token, method: "DELETE" });
    onAtualizada?.();
  };

  const darProgresso = async () => {
    if (!proximoStatus) return;
    setEnviando(true);
    try {
      // Chamada real: PUT /tarefas/:id — avança o status da tarefa.
      const atualizada = await apiFetch(`/tarefas/${tarefa.id}`, {
        token,
        method: "PUT",
        body: {
          cronogramaId: tarefa.cronogramaId,
          descricao: tarefa.descricao,
          responsavelId: tarefa.responsavelId,
          dataInicio: tarefa.dataInicio,
          prazoFinal: tarefa.prazoFinal,
          prioridade: tarefa.prioridade,
          observacao: tarefa.observacao,
          evidenciaUrl: tarefa.evidenciaUrl,
          status: proximoStatus,
          concluidaEm: proximoStatus === "CONCLUIDA" ? dayjs().format("DD/MM/YYYY HH:mm:ss") : tarefa.concluidaEm,
        },
      });
      onAtualizada?.(atualizada);
    } finally {
      setEnviando(false);
    }
  };

  const enviarComprovante = async (file) => {
    // Upload do comprovante (documento ou pagamento, conforme a tarefa) e
    // criação real do registro em Documento (POST /documentos).
    const url = await uploadArquivoPublico({
      token,
      bucket: COMPROVANTES_BUCKET,
      pasta: `comprovantes-tarefa/${eventoId}`,
      file,
    });
    const documento = await apiFetch("/documentos", {
      token,
      method: "POST",
      body: {
        eventoId,
        tarefaId: tarefa.id,
        enviadoPorId: userId,
        nomeArquivo: file.name,
        tipo: "COMPROVANTE",
        url,
        visibilidade: VISIBILIDADE_POR_PAPEL[role] ?? "EQUIPE",
      },
    });
    onAtualizada?.(tarefa, documento);
  };

  if (editando) {
    return (
      <li className="rounded-lg border border-amber-300 bg-amber-50/40 p-4 space-y-3">
        {erroEdicao && (
          <div className="bg-red-50 text-red-600 text-xs p-2 rounded-lg border border-red-200">{erroEdicao}</div>
        )}
        <CamposTarefa valores={campos} onChange={setCampos} candidatos={candidatos} />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditando(false)}
            disabled={salvandoEdicao}
            className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={salvarEdicao}
            disabled={salvandoEdicao}
            className="px-3 py-1.5 text-xs font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-50"
          >
            {salvandoEdicao ? "Salvando..." : "Salvar tarefa"}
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

      {(podeAgir || podeEditarCronograma) && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {podeAgir && proximoStatus && (
            <button
              type="button"
              onClick={darProgresso}
              disabled={enviando}
              className="px-3 py-1.5 text-xs font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
            >
              {enviando ? "Atualizando..." : "Dar progresso"}
            </button>
          )}
          {podeAgir && <ComprovanteUpload label="Enviar comprovante" onUpload={enviarComprovante} />}
          {podeEditarCronograma && (
            <>
              <button
                type="button"
                onClick={iniciarEdicao}
                className="px-3 py-1.5 text-xs font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
              >
                Editar
              </button>
              <button
                type="button"
                onClick={removerTarefa}
                className="px-3 py-1.5 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
              >
                Remover
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

// Formulário de nova tarefa, usado pelo organizador para acrescentar itens a
// um cronograma já existente (mesmos campos de CamposTarefa/TarefaItem).
function NovaTarefaForm({ cronogramaId, token, candidatos, onCriada, onCancelar }) {
  const [campos, setCampos] = useState({
    descricao: "",
    responsavelId: "",
    prioridade: "5",
    dataInicio: "",
    prazoFinal: "",
    observacao: "",
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const salvar = async () => {
    if (!campos.descricao.trim()) {
      setErro("Toda tarefa precisa de uma descrição.");
      return;
    }
    const prioridade = Number(campos.prioridade);
    if (Number.isNaN(prioridade) || prioridade < 0 || prioridade > 10) {
      setErro("A prioridade deve ser um número entre 0 e 10.");
      return;
    }
    setEnviando(true);
    try {
      await apiFetch("/tarefas", {
        token,
        method: "POST",
        body: {
          cronogramaId,
          descricao: campos.descricao.trim(),
          responsavelId: campos.responsavelId ? Number(campos.responsavelId) : undefined,
          dataInicio: campos.dataInicio || undefined,
          prazoFinal: campos.prazoFinal || undefined,
          prioridade,
          observacao: campos.observacao || undefined,
          status: "PENDENTE",
        },
      });
      onCriada?.();
    } catch (err) {
      setErro(err.message || "Erro ao adicionar a tarefa.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50/40 p-4">
      {erro && (
        <div className="bg-red-50 text-red-600 text-xs p-2 rounded-lg border border-red-200">{erro}</div>
      )}
      <CamposTarefa valores={campos} onChange={setCampos} candidatos={candidatos} />
      <div className="flex justify-end gap-2">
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
          disabled={enviando}
          className="px-3 py-1.5 text-xs font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-50"
        >
          {enviando ? "Salvando..." : "Adicionar tarefa"}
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
// organizador/administrador pode editar a estrutura do cronograma (editar,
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
  onTarefaAtualizada,
}) {
  const [candidatos, setCandidatos] = useState([]);
  const [adicionando, setAdicionando] = useState(false);

  useEffect(() => {
    if (!podeEditarCronograma) return;
    // Chamada real: GET /auth (lista de usuários) para montar os candidatos a
    // responsável, igual ao CriarCronogramaForm.
    apiFetch("/auth", { token })
      .then((usuarios) => setCandidatos((usuarios || []).filter((u) => u.papel !== "CLIENTE")))
      .catch(() => setCandidatos([]));
  }, [podeEditarCronograma, token]);

  if (!cronograma) return null;
  const tarefas = cronograma.tarefas ?? [];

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
              eventoId={eventoId}
              canEdit={canEdit}
              podeEditarCronograma={podeEditarCronograma}
              candidatos={candidatos}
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
    </div>
  );
}
