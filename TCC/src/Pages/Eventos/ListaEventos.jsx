import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { AuthContext } from "#hooks/useAuth.jsx";
import { apiFetch } from "#lib/api.js";
import { StatusBadge } from "#components/eventos/StatusBadge.jsx";
import { Button } from "../../components/ui/button";

// Cada cargo enxerga um recorte diferente da lista de eventos:
// - CLIENTE: só os próprios eventos (filtro pelo id do JWT).
// - FORNECEDOR / FUNCIONARIO: só eventos em que participam.
// - ORGANIZADOR / ADMINISTRADOR: todos os eventos do sistema.
function construirQuery(role, userId) {
  if (role === "CLIENTE") return `?clienteId=${userId}`;
  if (role === "FORNECEDOR" || role === "FUNCIONARIO") return `?participanteUsuarioId=${userId}`;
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

  useEffect(() => {
    if (!role || !userId) return;
    setCarregando(true);
    // Chamada real: GET /eventos (com filtro por clienteId ou
    // participanteUsuarioId, conforme o cargo do usuário logado).
    apiFetch(`/eventos${construirQuery(role, userId)}`, { token })
      .then((data) => setEventos(Array.isArray(data) ? data : []))
      .catch((e) => setErro(e.message || "Erro ao buscar eventos"))
      .finally(() => setCarregando(false));
  }, [role, userId, token]);

  const eventosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return eventos;
    return eventos.filter((e) => e.nome.toLowerCase().includes(termo));
  }, [eventos, busca]);

  const veNomeCliente = role === "ORGANIZADOR" || role === "ADMINISTRADOR";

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
              <Button
                type="button"
                onClick={() => navigate("/encomendar-evento")}
                className="bg-amber-600 text-white hover:bg-amber-700"
              >
                Encomendar evento
              </Button>
            )}
          </div>
        ) : (
          <ul className="space-y-3">
            {eventosFiltrados.map((evento) => (
              <li key={evento.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/eventos/${evento.id}`)}
                  className="w-full text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {evento.nome}
                        <span className="ml-2 font-normal text-slate-500">
                          —{" "}
                          {dayjs(evento.dataEvento).isValid()
                            ? dayjs(evento.dataEvento).format("DD/MM/YYYY")
                            : evento.dataEvento}
                        </span>
                      </p>
                      {veNomeCliente && evento.cliente && (
                        <p className="text-xs text-slate-500">Cliente: {evento.cliente.nome}</p>
                      )}
                    </div>
                    <StatusBadge status={evento.status} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
