import { useContext, useEffect, useState } from "react";
import { AuthContext } from "#hooks/useAuth.jsx";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { ComprovanteUpload } from "#components/eventos/ComprovanteUpload.jsx";

const COMPROVANTES_BUCKET = "Comprovantes";

const FORMATOS_ARQUIVO_ACEITOS = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const VISIBILIDADE_POR_PAPEL = {
  CLIENTE: "CLIENTE",
  FORNECEDOR: "FORNECEDOR",
  ORGANIZADOR: "EQUIPE",
  ADMINISTRADOR: "EQUIPE",
  FUNCIONARIO: "EQUIPE",
};

// Mesmo recorte de "quais eventos o cargo enxerga" usado em outras telas de evento
// — reaproveitado aqui para o select de evento ao enviar um comprovante.
function construirQueryEventos(role, userId) {
  if (role === "CLIENTE") return `?clienteId=${userId}`;
  if (role === "FORNECEDOR" || role === "FUNCIONARIO") return `?participanteUsuarioId=${userId}`;
  return "";
}

// "Meus Documentos": funcionário vê os próprios comprovantes;
// organizador/administrador acompanham os de toda a equipe (o backend já faz
// esse recorte em GET /documentos/meus).
export function MeusDocumentos() {
  const { token, decoded } = useContext(AuthContext);
  const role = decoded?.cargo;
  const userId = Number(decoded?.sub);

  const [comprovantes, setComprovantes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [eventos, setEventos] = useState([]);
  const [mostrarUploadComp, setMostrarComp] = useState(false);
  const [eventoUpload, setEventoUpload] = useState("");
  const [eventoObj, setEventoUploadObj] = useState({});
  const [enviandoArquivo, setEnviandoArquivo] = useState(false);
  const [tarefa, setTarefaUpload] = useState();

  const veTodos = role === "ORGANIZADOR" || role === "ADMINISTRADOR";

  useEffect(() => {
    if (!token) return;
    setCarregando(true);
    apiFetch("/documentos/meus", { token })
      .then((d) => setComprovantes(Array.isArray(d) ? d.filter((doc) => doc.tipo !== "RELATORIO") : []))
      .catch((e) => setErro(e.message || "Erro ao carregar os documentos."))
      .finally(() => setCarregando(false));
  }, [token]);

  useEffect(() => {
    if (!mostrarUploadComp || !role || !userId || eventos.length > 0) return;
    apiFetch(`/eventos${construirQueryEventos(role, userId)}`, { token })
      .then((data) => setEventos(Array.isArray(data) ? data : []))
      .catch(() => setEventos([]));
  }, [mostrarUploadComp, role, userId, token, eventos.length]);

  const enviarComoComprovante = async (file) => {
    if (!eventoObj?.id) {
      setErro("Selecione o evento antes de enviar o arquivo.");
      return;
    }
    setEnviandoArquivo(true);
    setErro("");
    try {
      const url = await uploadArquivoPublico({
        token,
        bucket: COMPROVANTES_BUCKET,
        pasta: `comprovantes/${eventoObj.id}`,
        arquivo: file,
      });
      const documento = await apiFetch("/documentos", {
        token,
        method: "POST",
        body: {
          eventoId: eventoObj.id,
          tarefaId: tarefa ? Number(tarefa) : undefined,
          enviadoPorId: userId,
          nomeArquivo: file.name,
          tipo: "COMPROVANTE",
          url,
          visibilidade: VISIBILIDADE_POR_PAPEL[role] ?? "EQUIPE",
        },
      });
      setComprovantes((atual) => [documento, ...atual]);
      setMostrarComp(false);
      setEventoUpload("");
      setEventoUploadObj({});
      setTarefaUpload("");
    } catch (e) {
      setErro(e.message || "Erro ao enviar o comprovante.");
    } finally {
      setEnviandoArquivo(false);
    }
  };

  if (carregando) {
    return <p className="text-sm text-gray-500 p-8">Carregando documentos...</p>;
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Meus Documentos</h1>
          <p className="text-sm text-gray-500">
            {veTodos ? "Comprovantes de toda a equipe." : "Seus comprovantes enviados."}
          </p>
        </div>

        {erro && (
          <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">{erro}</div>
        )}

        <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
          <h2 className="text-lg font-bold text-slate-800">Comprovantes</h2>
          <button
            type="button"
            onClick={() => setMostrarComp((atual) => !atual)}
            className="px-3 py-1.5 text-xs font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            {mostrarUploadComp ? "Cancelar envio" : "Enviar arquivo"}
          </button>

          {mostrarUploadComp && (
            <div className="rounded-lg border border-amber-300 bg-amber-50/40 p-3 space-y-2">
              <label className="block text-xs font-medium text-slate-600">Evento</label>
              <select
                value={eventoUpload}
                onChange={(e) => {
                  setEventoUpload(e.target.value);
                  setEventoUploadObj(e.target.value ? JSON.parse(e.target.value) : {});
                }}
                className="w-full rounded-lg border border-gray-300 p-2 text-sm bg-white"
              >
                <option value="">Selecione o evento...</option>
                {eventos.map((ev) => (
                  <option key={ev.id} value={JSON.stringify(ev)}>
                    {ev.nome} — {ev.dataEvento}
                  </option>
                ))}
              </select>

              <select
                value={tarefa}
                onChange={(e) => setTarefaUpload(e.target.value)}
                disabled={Object.keys(eventoObj).length === 0}
                className="w-full rounded-lg border border-gray-300 p-2 text-sm bg-white"
              >
                <option value="">Selecione a tarefa...</option>

                {Object.keys(eventoObj).length > 0 &&
                  eventoObj?.cronograma?.tarefas?.length > 0 &&
                  eventoObj.cronograma.tarefas.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.descricao} — {t.prazoFinal}
                    </option>
                  ))}
              </select>

              <ComprovanteUpload
                label={enviandoArquivo ? "Enviando..." : "Escolher arquivo"}
                accept=".doc,.docx,.pdf"
                formatosAceitos={FORMATOS_ARQUIVO_ACEITOS}
                disabled={enviandoArquivo || !eventoObj?.id}
                onUpload={enviarComoComprovante}
              />
            </div>
          )}
          {comprovantes.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum comprovante enviado até o momento.</p>
          ) : (
            <ul className="space-y-2">
              {comprovantes.map((d) => (
                <li key={d.id}>
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border border-gray-200 p-3 text-sm hover:bg-gray-50 transition-colors"
                  >
                    <span>
                      <span className="font-medium text-slate-700">{d.nomeArquivo}</span>
                      <span className="block text-xs text-slate-500">
                        {d.evento?.nome ?? "Evento removido"}
                        {veTodos && d.enviadoPor && ` · enviado por ${d.enviadoPor.nome}`}
                      </span>
                    </span>
                    <span className="text-amber-700 underline text-xs shrink-0">Ver</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
