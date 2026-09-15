import { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { AuthContext } from "#hooks/useAuth.jsx";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { FASES, getFase, canEditEvento } from "#lib/eventoFase.js";
import { StatusBadge } from "#components/eventos/StatusBadge.jsx";
import { ItensEventoEditor } from "#components/eventos/ItensEventoEditor.jsx";
import { CronogramaView } from "#components/eventos/CronogramaView.jsx";
import { CriarCronogramaForm } from "#components/eventos/CriarCronogramaForm.jsx";
import { ComprovantesList } from "#components/eventos/ComprovantesList.jsx";
import { ListaPagamentos } from "#components/eventos/ListaPagamentos.jsx";
import { SolicitarPagamentoModal } from "#components/eventos/SolicitarPagamentoModal.jsx";
import { ComprovanteUpload } from "#components/eventos/ComprovanteUpload.jsx";
import { Button } from "../../components/ui/button";

const CONTRATOS_BUCKET = "Contrato";
const inputCls =
  "w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-500";

// Papéis que podem editar os campos básicos do evento (nome, data,
// horários, observação, itens) enquanto ele estiver em fase de proposta.
const PODE_EDITAR_BASICO = ["CLIENTE", "ORGANIZADOR", "ADMINISTRADOR"];
// Além dos campos básicos, Organizador/Administrador também editam
// montagem/desmontagem e o contrato.
const PODE_EDITAR_ORGANIZACAO = ["ORGANIZADOR", "ADMINISTRADOR"];

export function DetalheEvento() {
  const { id } = useParams();
  const { token, decoded } = useContext(AuthContext);
  const navigate = useNavigate();
  const role = decoded?.cargo;
  const userId = Number(decoded?.sub);

  const [evento, setEvento] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [campos, setCampos] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [criandoCronograma, setCriandoCronograma] = useState(false);

  const carregarEvento = () => {
    setCarregando(true);
    // Chamada real: GET /eventos/:id (evento com cliente, itens,
    // cronograma+tarefas, pagamentos e documentos incluídos).
    return apiFetch(`/eventos/${id}`, { token })
      .then((data) => {
        setEvento(data);
        setCampos({
          nome: data.nome ?? "",
          dataEvento: data.dataEvento ?? "",
          horarioInicio: data.horarioInicio ?? "",
          horarioTermino: data.horarioTermino ?? "",
          observacao: data.observacao ?? "",
          horarioMontagem: data.horarioMontagem ?? "",
          horarioDesmontagem: data.horarioDesmontagem ?? "",
          contratoAceito: Boolean(data.contratoAceitoEm),
        });
      })
      .catch((e) => setErro(e.message || "Erro ao carregar o evento"))
      .finally(() => setCarregando(false));
  };

  useEffect(() => {
    if (!id || !token) return;
    carregarEvento();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, token]);

  if (carregando) {
    return <p className="text-sm text-gray-500 p-8">Carregando evento...</p>;
  }
  if (erro && !evento) {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">{erro}</div>
      </div>
    );
  }
  if (!evento) return null;

  const fase = getFase(evento.status);
  const editavelPorStatus = canEditEvento(evento.status);
  const editavelCamposBasicos =
    editavelPorStatus && fase === FASES.PROPOSTA && PODE_EDITAR_BASICO.includes(role);
  const editavelCamposOrganizacao =
    editavelCamposBasicos && PODE_EDITAR_ORGANIZACAO.includes(role);

  // Fornecedor/Técnico ainda não acompanham cronograma/comprovantes na
  // fase de proposta (o evento nem foi contratado ainda).
  const mostrarAcompanhamento = fase !== FASES.PROPOSTA;
  const podeCriarCronograma =
    editavelPorStatus &&
    fase === FASES.EXECUCAO &&
    PODE_EDITAR_ORGANIZACAO.includes(role) &&
    !evento.cronograma;
  const podeSolicitarPagamento =
    editavelPorStatus &&
    fase === FASES.EXECUCAO &&
    ["ORGANIZADOR", "ADMINISTRADOR", "FORNECEDOR", "TECNICO"].includes(role);
  const clientePodePagar = editavelPorStatus && fase === FASES.EXECUCAO && role === "CLIENTE";

  const atualizarCampo = (campo) => (e) =>
    setCampos((prev) => ({ ...prev, [campo]: e.target.value }));

  const salvarAlteracoes = async () => {
    setErro("");
    setSucesso("");
    setSalvando(true);
    try {
      const payload = {
        nome: campos.nome,
        dataEvento: campos.dataEvento,
        horarioInicio: campos.horarioInicio,
        horarioTermino: campos.horarioTermino,
        observacao: campos.observacao,
      };
      if (editavelCamposOrganizacao) {
        payload.horarioMontagem = campos.horarioMontagem;
        payload.horarioDesmontagem = campos.horarioDesmontagem;
        payload.contratoAceitoEm = campos.contratoAceito
          ? evento.contratoAceitoEm || dayjs().format("DD/MM/YYYY HH:mm:ss")
          : null;
      }
      // Chamada real: PUT /eventos/:id.
      const atualizado = await apiFetch(`/eventos/${id}`, { token, method: "PUT", body: payload });
      setEvento((prev) => ({ ...prev, ...atualizado }));
      setSucesso("Alterações salvas com sucesso.");
    } catch (err) {
      setErro(err.message || "Erro ao salvar alterações.");
    } finally {
      setSalvando(false);
    }
  };

  const substituirContrato = async (file) => {
    const url = await uploadArquivoPublico({
      token,
      bucket: CONTRATOS_BUCKET,
      pasta: `contratos/${evento.id}`,
      file,
    });
    // Chamada real: PUT /eventos/:id (apenas o campo contratoUrl).
    const atualizado = await apiFetch(`/eventos/${id}`, {
      token,
      method: "PUT",
      body: { contratoUrl: url },
    });
    setEvento((prev) => ({ ...prev, ...atualizado }));
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-sm text-slate-500 hover:text-slate-700"
        >
          ← Voltar para a lista
        </button>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">{evento.nome}</h1>
            {evento.cliente && (
              <p className="text-sm text-gray-500">Cliente: {evento.cliente.nome}</p>
            )}
          </div>
          <StatusBadge status={evento.status} />
        </div>

        {erro && (
          <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">{erro}</div>
        )}
        {sucesso && (
          <div className="bg-green-50 text-green-600 text-sm p-3 rounded-lg border border-green-200">
            {sucesso}
          </div>
        )}

        {/* Dados do evento */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
          <h2 className="text-lg font-bold text-slate-800">Dados do evento</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium">Nome do evento</label>
              <input
                type="text"
                disabled={!editavelCamposBasicos}
                value={campos.nome}
                onChange={atualizarCampo("nome")}
                className={inputCls}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Data</label>
              <input
                type="date"
                disabled={!editavelCamposBasicos}
                value={campos.dataEvento}
                onChange={atualizarCampo("dataEvento")}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Início</label>
                <input
                  type="time"
                  disabled={!editavelCamposBasicos}
                  value={campos.horarioInicio}
                  onChange={atualizarCampo("horarioInicio")}
                  className={inputCls}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Término</label>
                <input
                  type="time"
                  disabled={!editavelCamposBasicos}
                  value={campos.horarioTermino}
                  onChange={atualizarCampo("horarioTermino")}
                  className={inputCls}
                />
              </div>
            </div>

            {editavelCamposOrganizacao && (
              <div className="grid grid-cols-2 gap-4 sm:col-span-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Montagem</label>
                  <input
                    type="time"
                    value={campos.horarioMontagem}
                    onChange={atualizarCampo("horarioMontagem")}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Desmontagem</label>
                  <input
                    type="time"
                    value={campos.horarioDesmontagem}
                    onChange={atualizarCampo("horarioDesmontagem")}
                    className={inputCls}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium">Observação</label>
              <textarea
                rows={3}
                disabled={!editavelCamposBasicos}
                value={campos.observacao}
                onChange={atualizarCampo("observacao")}
                className={inputCls}
              />
            </div>
          </div>

          {(PODE_EDITAR_ORGANIZACAO.includes(role) || evento.contratoUrl) && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <label className="text-sm font-medium">Contrato</label>
              <div className="flex flex-wrap items-center gap-3">
                {evento.contratoUrl && (
                  <a
                    href={evento.contratoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-700 underline text-sm"
                  >
                    Ver contrato atual
                  </a>
                )}
                {editavelCamposOrganizacao && (
                  <ComprovanteUpload
                    label={evento.contratoUrl ? "Substituir contrato" : "Enviar contrato"}
                    formatosAceitos={["application/pdf", "text/html"]}
                    accept=".pdf,.html"
                    onUpload={substituirContrato}
                  />
                )}
              </div>
              {editavelCamposOrganizacao && (
                <label className="flex items-center gap-2 text-sm pt-1">
                  <input
                    type="checkbox"
                    checked={campos.contratoAceito}
                    onChange={(e) => setCampos((prev) => ({ ...prev, contratoAceito: e.target.checked }))}
                    className="h-4 w-4 accent-amber-500"
                  />
                  Contrato aceito pelo cliente
                </label>
              )}
            </div>
          )}

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <h3 className="text-sm font-semibold text-slate-700">Itens do evento</h3>
            <ItensEventoEditor
              eventoId={evento.id}
              token={token}
              itens={evento.itens ?? []}
              editable={editavelCamposBasicos}
              onItensChange={(itens) => setEvento((prev) => ({ ...prev, itens }))}
            />
          </div>

          {editavelCamposBasicos && (
            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button
                type="button"
                disabled={salvando}
                onClick={salvarAlteracoes}
                className="bg-amber-600 text-white hover:bg-amber-700"
              >
                {salvando ? "Salvando..." : "Salvar alterações"}
              </Button>
            </div>
          )}
        </section>

        {mostrarAcompanhamento && (
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">Cronograma</h2>
              {podeCriarCronograma && !criandoCronograma && (
                <Button
                  type="button"
                  onClick={() => setCriandoCronograma(true)}
                  className="bg-amber-600 text-white hover:bg-amber-700"
                >
                  Criar cronograma
                </Button>
              )}
            </div>

            {criandoCronograma ? (
              <CriarCronogramaForm
                eventoId={evento.id}
                token={token}
                onCancelar={() => setCriandoCronograma(false)}
                onCriado={() => {
                  setCriandoCronograma(false);
                  carregarEvento();
                }}
              />
            ) : evento.cronograma ? (
              <CronogramaView
                cronograma={evento.cronograma}
                role={role}
                userId={userId}
                token={token}
                eventoId={evento.id}
                canEdit={editavelPorStatus && fase === FASES.EXECUCAO}
                onTarefaAtualizada={() => carregarEvento()}
              />
            ) : (
              <p className="text-sm text-gray-500">Cronograma ainda não criado.</p>
            )}
          </section>
        )}

        {mostrarAcompanhamento && (
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-800">Comprovantes</h2>
            <ComprovantesList documentos={evento.documentos ?? []} role={role} userId={userId} />
          </section>
        )}

        {mostrarAcompanhamento && (
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">Pagamentos</h2>
              {podeSolicitarPagamento && (
                <SolicitarPagamentoModal
                  eventoId={evento.id}
                  token={token}
                  registradoPorId={userId}
                  onCriado={(pagamento) =>
                    setEvento((prev) => ({ ...prev, pagamentos: [...(prev.pagamentos ?? []), pagamento] }))
                  }
                />
              )}
            </div>
            <ListaPagamentos
              pagamentos={evento.pagamentos ?? []}
              role={role}
              userId={userId}
              token={token}
              podePagar={clientePodePagar}
              onAtualizado={(pagamento) =>
                setEvento((prev) => ({
                  ...prev,
                  pagamentos: (prev.pagamentos ?? []).map((p) => (p.id === pagamento.id ? pagamento : p)),
                }))
              }
            />
          </section>
        )}
      </div>
    </div>
  );
}
