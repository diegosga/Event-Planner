import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "#hooks/useAuth.jsx";
import { apiFetch } from "#lib/api.js";
import { StatusBadge } from "#components/eventos/StatusBadge.jsx";

const STATUS_DELETAVEIS = ["RASCUNHO", "ENCERRADO", "CANCELADO"];

function construirQuery(role, userId) {
  if (role === "CLIENTE") return `?clienteId=${userId}`;
  return "";
}

export function ListaEventos() {
  const { token, decoded } = useContext(AuthContext);
  const navigate = useNavigate();
  const role = decoded?.cargo;
  const userId = Number(decoded?.sub);

  const [eventos, setEventos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [excluindoId, setExcluindoId] = useState(null);

  useEffect(() => {
    if (!role || !userId) return;
    setCarregando(true);
    apiFetch(`/eventos${construirQuery(role, userId)}`, { token })
      .then((data) => setEventos(Array.isArray(data) ? data : []))
      .catch((e) => setErro(e.message || "Erro ao buscar eventos"))
      .finally(() => setCarregando(false));
  }, [role, userId, token]);

  const eventosFiltrados = useMemo(() => {
    let termo = busca.trim().toLowerCase();
    if (!termo) return eventos;    
    return eventos.filter((obj) =>Object.values(obj).some(
      (valor)=>String(valor).toLowerCase().includes(termo))
    );
  }, [eventos, busca]);

  const veNomeCliente = role === "ADMINISTRADOR";
  // O administrador exclui em qualquer status; o cliente, só em rascunho, encerrado ou cancelado.
  const podeExcluir = (evento) =>
    role === "ADMINISTRADOR" || (role === "CLIENTE" && STATUS_DELETAVEIS.includes(evento.status));

  async function excluirEvento(evento) {
    const emAndamento = !STATUS_DELETAVEIS.includes(evento.status);
    const aviso = emAndamento
      ? `O evento "${evento.nome}" está em andamento. Excluí-lo apaga também o contrato, os aditivos, os pagamentos, ` +
        `o cronograma, os documentos e o histórico dele. Essa ação não pode ser desfeita. Deseja continuar?`
      : `Excluir o evento "${evento.nome}"? Essa ação não pode ser desfeita.`;
    if (!window.confirm(aviso)) return;
    setErro("");
    setExcluindoId(evento.id);
    try {
      await apiFetch(`/eventos/${evento.id}`, { token, method: "DELETE" });
      setEventos((atuais) => atuais.filter((e) => e.id !== evento.id));
    } catch (e) {
      setErro(e.message || "Erro ao excluir evento");
    } finally {
      setExcluindoId(null);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Acompanhar eventos</h1>
          <p className="text-sm text-gray-500">
            {role === "CLIENTE"
              ? "Seus eventos solicitados e em andamento."
              : "Eventos cadastrados no sistema."}
          </p>
        </div>

        <input
          type="text"
          placeholder="Buscar por nome do evento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
        />

        {erro && (
          <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">{erro}</div>
        )}

        {carregando ? (
          <p className="text-sm text-gray-500">Carregando eventos...</p>
        ) : eventosFiltrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="text-gray-500">Sem eventos no momento</p>
            {role === "CLIENTE" && (
              <button className="cursor-pointer inline-flex shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-3 bg-amber-600 text-white hover:bg-amber-700"
                type="button"
                onClick={() => navigate("/encomendar-evento")}
              >
                Encomendar evento
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-3">
            {eventosFiltrados.map((evento) => (
              <li key={evento.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/eventos/${evento.id}`)}
                  className="cursor-pointer flex-1 min-w-0 text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {evento.nome}
                        <span className="ml-2 font-normal text-slate-500">
                          —{" Data do evento: "}
                          {evento.dataEvento}
                        </span>
                      </p>
                      {veNomeCliente && evento.cliente && (
                        <p className="text-xs text-slate-500">Cliente: {evento.cliente.nome}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {evento.cancelamentoSolicitadoEm && !["ENCERRADO", "CANCELADO"].includes(evento.status) && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                          Cancelamento solicitado
                        </span>
                      )}
                      <span className="text-sm text-slate-500">Status do evento:</span>
                      <StatusBadge status={evento.status} />
                    </div>
                  </div>
                </button>
                {podeExcluir(evento) && (
                  <button
                    type="button"
                    onClick={() => excluirEvento(evento)}
                    disabled={excluindoId === evento.id}
                    title="Excluir evento"
                    className="cursor-pointer shrink-0 rounded-2xl border border-red-200 bg-white px-4 text-sm font-medium text-red-600 shadow-sm hover:bg-red-50 transition-all disabled:pointer-events-none disabled:opacity-50"
                  >
                    {excluindoId === evento.id ? "Excluindo..." : "Excluir"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
