import { useState } from "react";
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

function TarefaItem({ tarefa, role, userId, token, eventoId, canEdit, onAtualizada }) {
  const [enviando, setEnviando] = useState(false);
  const destacada = dependeDoUsuario(tarefa, role, userId);
  const podeAgir = canEdit && tarefa.responsavelId === userId;
  const proximoStatus = PROXIMO_STATUS[tarefa.status];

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

      {podeAgir && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {proximoStatus && (
            <button
              type="button"
              onClick={darProgresso}
              disabled={enviando}
              className="px-3 py-1.5 text-xs font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
            >
              {enviando ? "Atualizando..." : "Dar progresso"}
            </button>
          )}
          <ComprovanteUpload label="Enviar comprovante" onUpload={enviarComprovante} />
        </div>
      )}
    </li>
  );
}

// Visualização do cronograma do evento (Cronograma + Tarefa[] no schema —
// não existe uma tabela de "etapas" separada, então cada Tarefa é
// apresentada como um item da lista, na ordem em que foi criada).
export function CronogramaView({ cronograma, role, userId, token, eventoId, canEdit, onTarefaAtualizada }) {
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
              onAtualizada={onTarefaAtualizada}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
