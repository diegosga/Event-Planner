import { useContext, useEffect, useMemo, useState } from "react";
import {
  ClipboardCheck,
  ExternalLink,
  FileChartColumn,
  FileSignature,
  FileText,
  Files,
  FolderOpen,
  Receipt,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { abrirArquivoComoBlob } from "#lib/supabaseStorage.js";
import { AuthContext } from "#hooks/useAuth.jsx";
import { apiFetch } from "#lib/api.js";

const CATEGORIAS = [
  {
    id: "contratos",
    nome: "Contratos",
    icone: FileSignature,
    tipos: ["Primeiro contrato do evento", "Contrato assinado"],
  },
  { id: "pagamentos", nome: "Pagamentos", icone: Receipt, tipos: ["Comprovante de pagamento"] },
  { id: "comprovantes", nome: "Comprovantes", icone: FileText, tipos: ["COMPROVANTE"] },
  {
    id: "tarefas",
    nome: "Evidências de tarefas",
    icone: ClipboardCheck,
    tipos: ["Evidencia de tarefa", "Evidencia de conclusão da tarefa"],
  },
  { id: "relatorios", nome: "Relatórios", icone: FileChartColumn, tipos: ["RELATORIO"] },
  { id: "outros", nome: "Outros", icone: FolderOpen, tipos: [] },
];

const NOMES_VISIBILIDADE = {
  CLIENTE: "Cliente",
  EQUIPE: "Equipe",
  PRIVADO: "Privado",
};

function categoriaDo(documento) {
  return CATEGORIAS.find((c) => c.tipos.includes(documento.tipo))?.id ?? "outros";
}

function normalizar(texto) {
  return (texto ?? "")
    .toString()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

function textoBuscavel(documento) {
  return normalizar(
    [
      documento.nomeArquivo,
      documento.tipo,
      documento.evento?.nome,
      documento.tarefa?.descricao,
      documento.enviadoPor?.nome,
    ].join(" ")
  );
}

export function MeusDocumentos() {
  const { token, decoded } = useContext(AuthContext);
  const ehAdmin = decoded?.cargo === "ADMINISTRADOR";

  const [documentos, setDocumentos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [busca, setBusca] = useState("");
  const [categoriaAtiva, setCategoriaAtiva] = useState("todas");
  const [eventoFiltro, setEventoFiltro] = useState("");
  const [abrindoId, setAbrindoId] = useState(null);
  const [excluindoId, setExcluindoId] = useState(null);

  const abrirDocumento = async (documento) => {
    setAbrindoId(documento.id);
    setErro("");
    try {
      await abrirArquivoComoBlob(documento.url);
    } catch (e) {
      setErro(e.message || "Erro ao abrir o documento.");
    } finally {
      setAbrindoId(null);
    }
  };

  // Só o administrador exclui documentos (de qualquer autor) — o backend
  // confere o mesmo pelo CASL.
  const excluirDocumento = async (documento) => {
    if (!window.confirm(`Excluir o documento "${documento.nomeArquivo}"?`)) return;
    setExcluindoId(documento.id);
    setErro("");
    try {
      await apiFetch(`/documentos/${documento.id}`, { token, method: "DELETE" });
      setDocumentos((atuais) => atuais.filter((d) => d.id !== documento.id));
    } catch (e) {
      setErro(e.message || "Erro ao excluir o documento.");
    } finally {
      setExcluindoId(null);
    }
  };

  useEffect(() => {
    if (!token) return;
    apiFetch("/documentos/meus", { token })
      .then((d) => setDocumentos(Array.isArray(d) ? d : []))
      .catch((e) => setErro(e.message || "Erro ao carregar os documentos."))
      .finally(() => setCarregando(false));
  }, [token]);

  const eventosDosDocumentos = useMemo(() => {
    const mapa = new Map();
    for (const d of documentos) {
      if (d.evento) mapa.set(d.evento.id, d.evento);
    }
    return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome));
  }, [documentos]);

  const filtrados = useMemo(() => {
    const termo = normalizar(busca.trim());
    return documentos.filter(
      (d) =>
        (!eventoFiltro || String(d.eventoId) === eventoFiltro) &&
        (!termo || textoBuscavel(d).includes(termo))
    );
  }, [documentos, busca, eventoFiltro]);

  const porCategoria = useMemo(() => {
    const grupos = Object.fromEntries(CATEGORIAS.map((c) => [c.id, []]));
    for (const d of filtrados) grupos[categoriaDo(d)].push(d);
    return grupos;
  }, [filtrados]);


  const categoriasComDocumentos = useMemo(() => {
    const existentes = new Set(documentos.map(categoriaDo));
    return CATEGORIAS.filter((c) => existentes.has(c.id));
  }, [documentos]);

  const categoriasExibidas = (
    categoriaAtiva === "todas" ? categoriasComDocumentos : CATEGORIAS.filter((c) => c.id === categoriaAtiva)
  ).filter((c) => porCategoria[c.id].length > 0);

  const temFiltro = busca.trim() !== "" || eventoFiltro !== "";

  if (carregando) {
    return <p className="text-sm text-gray-500 p-8">Carregando documentos...</p>;
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Documentos</h1>
          <p className="text-sm text-gray-500">
            {ehAdmin
              ? "Todos os documentos dos eventos da plataforma."
              : "Contratos, pagamentos e comprovantes dos seus eventos."}
          </p>
        </div>

        {erro && (
          <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">{erro}</div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">

            {busca==="" && <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />}
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={
                ehAdmin
                  ? "Buscar por nome, evento, tarefa ou quem enviou..."
                  : "Buscar por nome, evento ou tarefa..."
              }
              className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
          <select
            value={eventoFiltro}
            onChange={(e) => setEventoFiltro(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white p-2 text-sm sm:w-64"
          >
            <option value="">Todos os eventos</option>
            {eventosDosDocumentos.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.nome}
              </option>
            ))}
          </select>
        </div>

        {documentos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <BotaoCategoria
              ativo={categoriaAtiva === "todas"}
              onClick={() => setCategoriaAtiva("todas")}
              icone={Files}
              nome="Todas"
              quantidade={filtrados.length}
            />
            {categoriasComDocumentos.map((c) => (
              <BotaoCategoria
                key={c.id}
                ativo={categoriaAtiva === c.id}
                onClick={() => setCategoriaAtiva(c.id)}
                icone={c.icone}
                nome={c.nome}
                quantidade={porCategoria[c.id].length}
              />
            ))}
          </div>
        )}

        {documentos.length === 0 ? (
          <EstadoVazio texto="Nenhum documento disponível até o momento." />
        ) : categoriasExibidas.length === 0 ? (
          <EstadoVazio
            texto="Nenhum documento encontrado com esses filtros."
            acao={
              temFiltro && (
                <button
                  type="button"
                  onClick={() => {
                    setBusca("");
                    setEventoFiltro("");
                  }}
                  className="mt-2 inline-flex items-center gap-1 text-xs text-amber-700 underline"
                >
                  <X className="size-3" /> Limpar filtros
                </button>
              )
            }
          />
        ) : (
          categoriasExibidas.map((c) => (
            <section key={c.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
                <c.icone className="size-5 text-amber-700" />
                {c.nome}
                <span className="text-sm font-normal text-slate-400">({porCategoria[c.id].length})</span>
              </h2>
              <ul className="space-y-2">
                {porCategoria[c.id].map((d) => (
                  <ItemDocumento
                    key={d.id}
                    documento={d}
                    mostrarDetalhesEquipe={ehAdmin}
                    abrindo={abrindoId === d.id}
                    onAbrir={() => abrirDocumento(d)}
                    podeExcluir={ehAdmin}
                    excluindo={excluindoId === d.id}
                    onExcluir={() => excluirDocumento(d)}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

function BotaoCategoria({ ativo, onClick, icone: Icone, nome, quantidade }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
        ativo ? "border-slate-800 bg-slate-800 text-white" : "border-gray-300 bg-white text-slate-700 hover:bg-gray-100"
      }`}
    >
      <Icone className="size-3.5" />
      {nome}
      <span className={ativo ? "text-slate-300" : "text-slate-400"}>{quantidade}</span>
    </button>
  );
}

function ItemDocumento({ documento: d, mostrarDetalhesEquipe, abrindo, onAbrir, podeExcluir, excluindo, onExcluir }) {
  const data = d.criadoEm?.split(" ")[0];
  return (
    <li className="flex items-stretch gap-2">
      <button
        type="button"
        onClick={onAbrir}
        disabled={abrindo || excluindo}
        className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 rounded-lg border border-gray-200 p-3 text-left text-sm hover:bg-gray-50 transition-colors disabled:cursor-wait disabled:opacity-60"
      >
        <span className="min-w-0">
          <span className="block truncate font-medium text-slate-700">{d.nomeArquivo}</span>
          <span className="block text-xs text-slate-500">
            {d.evento?.nome ?? "Evento removido"}
            {d.tarefa && ` · ${d.tarefa.descricao}`}
            {data && ` · ${data}`}
            {mostrarDetalhesEquipe && d.enviadoPor && ` · enviado por ${d.enviadoPor.nome}`}
          </span>
          {mostrarDetalhesEquipe && (
            <span className="mt-1 flex flex-wrap gap-1">
              {(d.visibilidade ?? []).map((v) => (
                <span
                  key={v}
                  className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-500"
                >
                  {NOMES_VISIBILIDADE[v] ?? v}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs text-amber-700 underline">
          {abrindo ? "Abrindo..." : "Ver"} <ExternalLink className="size-3" />
        </span>
      </button>
      {podeExcluir && (
        <button
          type="button"
          onClick={onExcluir}
          disabled={excluindo}
          title="Excluir documento"
          className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors disabled:cursor-wait disabled:opacity-60"
        >
          <Trash2 className="size-3.5" />
          {excluindo ? "Excluindo..." : "Excluir"}
        </button>
      )}
    </li>
  );
}

function EstadoVazio({ texto, acao }) {
  return (
    <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
      <FolderOpen className="mx-auto mb-2 size-8 text-slate-300" />
      <p className="text-sm text-gray-500">{texto}</p>
      {acao}
    </div>
  );
}
