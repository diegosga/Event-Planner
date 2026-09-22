import { useContext, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { AuthContext } from "#hooks/useAuth.jsx";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { FASES, FASE_FINALIZADA, getFase, canEditEvento } from "#lib/eventoFase.js";
import { StatusBadge } from "#components/eventos/StatusBadge.jsx";
import { ItensEventoEditor } from "#components/eventos/ItensEventoEditor.jsx";
import { CronogramaView } from "#components/eventos/CronogramaView.jsx";
import { CriarCronogramaForm } from "#components/eventos/CriarCronogramaForm.jsx";
import { ComprovantesList } from "#components/eventos/ComprovantesList.jsx";
import { HistoricoEvento } from "#components/eventos/HistoricoEvento.jsx";
import { ListaPagamentos } from "#components/eventos/ListaPagamentos.jsx";
import { SolicitarPagamentoModal } from "#components/eventos/SolicitarPagamentoModal.jsx";
import { ComprovanteUpload } from "#components/eventos/ComprovanteUpload.jsx";
import { Button } from "../../components/ui/button";
import { createClient } from "@supabase/supabase-js";
import gerarContrato from "../Cliente/gerarContrato";
import { detectarTipoDoTexto } from "#lib/supabaseStorage.js";
const CONTRATOS_BUCKET = "Contrato";
const inputCls =
  "w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-500";

// Papéis que podem editar os campos básicos do evento (nome, data,
// horários, observação, itens) enquanto ele estiver em fase de proposta.
const PODE_EDITAR_BASICO = ["CLIENTE", "ORGANIZADOR", "ADMINISTRADOR"];
// Além dos campos básicos, Organizador/Administrador também editam
// montagem/desmontagem e o contrato.
const PODE_EDITAR_ORGANIZACAO = ["ORGANIZADOR", "ADMINISTRADOR"];
// Criar e editar o cronograma (tarefas) é restrito ao Organizador — nem o
// Administrador tem acesso a essa parte.
const PODE_GERENCIAR_CRONOGRAMA = ["ORGANIZADOR"];

const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);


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
  const [transicionando, setTransicionando] = useState(false);
  const encerramentoAutomaticoRef = useRef(false);

  const atualizarStatus = async (novoStatus, extra = {}) => {
    setErro("");
    setSucesso("");
    setTransicionando(true);
    try {
      const atualizado = await apiFetch(`/eventos/${id}`, {
        token,
        method: "PUT",
        body: { status: novoStatus, ...extra },
      });
      setEvento((prev) => ({ ...prev, ...atualizado }));
      return atualizado;
    } catch (err) {
      setErro(err.message || "Erro ao atualizar o status do evento.");
      throw err;
    } finally {
      setTransicionando(false);
    }
  };

  const visualizarContrato = async (url) =>{
      const urlParts = url.split('/storage/v1/object/');
      if(urlParts.length>=2){
      const caminhoTotal = urlParts[1];
      const barra = caminhoTotal.indexOf('/');
      const bucket = caminhoTotal.substring(0, barra);
      const caminho = caminhoTotal.substring(barra + 1);
      const { data:download, error: downloadError} = await client.storage.from(bucket).download(caminho);
      if (downloadError) {
        console.error('Erro ao baixar:', downloadError.message);
        return;
    }
      const texto = await download.text();
      const tipo = detectarTipoDoTexto(texto);
      const blob = new Blob([download], {type: tipo});
      const urlBlob = URL.createObjectURL(blob);

      window.open(urlBlob, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    
  }}

  const carregarEvento = () => {
    setCarregando(true);

    return apiFetch(`/eventos/${id}`, { token })
      .then((data) => {
        setEvento(data);
        setCampos({
          nome: data.nome ?? "",
          qtd_conv: data.quantidadeConvidados ?? "",
          dataEvento: data.dataEvento ?? "",
          horarioInicio: data.horarioInicio ?? "",
          horarioTermino: data.horarioTermino ?? "",
          detalhes: data.detalhes ?? "",
          observacao: data.observacao ?? "",
          necessidadeAcessibilidade: data.necessidadeAcessibilidade ?? "",
          horarioMontagem: data.horarioMontagem ?? "",
          horarioDesmontagem: data.horarioDesmontagem ?? "",
        });
      })
      .catch((e) => setErro(e.message || "Erro ao carregar o evento"))
      .finally(() => setCarregando(false));
  };

  useEffect(() => {
    if (!id || !token) return;
    carregarEvento();
  }, [id, token,transicionando]);
  

  useEffect(() => {
    if (!evento || evento.status !== "EM_EXECUCAO") return;
    const tarefas = evento.cronograma?.tarefas ?? [];
    if (tarefas.length === 0) return;
    if (!tarefas.every((t) => t.status === "CONCLUIDA")) return;
    if (encerramentoAutomaticoRef.current) return;
    encerramentoAutomaticoRef.current = true;
    atualizarStatus("ENCERRADO").catch(() => {
      encerramentoAutomaticoRef.current = false;
    });
  }, [evento]);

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
  // Campos básicos só ficam abertos em RASCUNHO: uma vez que o cliente
  // assina o contrato (AGUARDANDO_APROVACAO), o conteúdo fica travado até a
  // confirmação da organização.
  const editavelCamposBasicos =
    editavelPorStatus && evento.status === "RASCUNHO" && PODE_EDITAR_BASICO.includes(role);
  const editavelCamposOrganizacao =
    editavelCamposBasicos && PODE_EDITAR_ORGANIZACAO.includes(role);

  const mostrarAcompanhamento = fase !== FASES.PROPOSTA;
  const podeCriarCronograma =
    editavelPorStatus &&
    evento.status === "CONTRATADO" &&
    PODE_GERENCIAR_CRONOGRAMA.includes(role) &&
    !evento.cronograma;
  const podeAprovarCronograma =
    editavelPorStatus &&
    evento.status === "EM_PLANEJAMENTO" &&
    PODE_GERENCIAR_CRONOGRAMA.includes(role) &&
    (evento.cronograma?.tarefas?.length ?? 0) > 0;
  // Criar/editar o cronograma é exclusivo do Organizador, em qualquer fase
  // de execução — CONTRATADO, EM_PLANEJAMENTO ou EM_EXECUCAO — não só depois
  // que o evento já está em execução.
  const podeEditarCronograma =
    editavelPorStatus && fase === FASES.EXECUCAO && PODE_GERENCIAR_CRONOGRAMA.includes(role);
  const podeSolicitarPagamento =
    editavelPorStatus &&
    fase === FASES.EXECUCAO &&
    ["ORGANIZADOR", "ADMINISTRADOR", "FORNECEDOR", "FUNCIONARIO"].includes(role);
  const clientePodePagar = editavelPorStatus && fase === FASES.EXECUCAO && role === "CLIENTE";

  // Fluxo de assinatura do contrato: o cliente envia o contrato assinado
  // (sai de RASCUNHO para AGUARDANDO_APROVACAO) e a organização confirma
  // essa assinatura (sai de AGUARDANDO_APROVACAO para CONTRATADO). O input
  // de envio continua disponível em AGUARDANDO_APROVACAO para o cliente
  // poder substituir o arquivo enviado antes da confirmação.
  const podeAssinarContrato =
    role === "CLIENTE" &&
    ["RASCUNHO", "AGUARDANDO_APROVACAO"].includes(evento.status) &&
    Boolean(evento.contratoUrl);
  // Cliente pode desistir do envio do contrato assinado enquanto o evento
  // ainda está em fase de proposta (RASCUNHO ou AGUARDANDO_APROVACAO) — a
  // URL enviada é removida e o status volta para RASCUNHO se necessário.
  const podeCancelarEnvioContrato =
    role === "CLIENTE" && fase === FASES.PROPOSTA && Boolean(evento.contratoAssinadoUrl);
  const podeConfirmarAssinatura =
    PODE_EDITAR_ORGANIZACAO.includes(role) && evento.status === "AGUARDANDO_APROVACAO";
  // Enquanto o evento está em fase de proposta (RASCUNHO ou aguardando a
  // confirmação da organização), "ver contrato" ainda aponta pro contrato
  // original. Assim que a organização confirma a assinatura, passa a
  // apontar pro contrato assinado enviado pelo cliente.
  const contratoAssinadoDisponivel = Boolean(evento.contratoAssinadoUrl);
  const contratoParaVisualizar = contratoAssinadoDisponivel ? evento.contratoAssinadoUrl : evento.contratoUrl;
  // Cancelamento é sempre iniciativa do cliente e vale a partir de qualquer
  // fase que ainda não tenha sido finalizada.
  const podeCancelar = role === "CLIENTE" && !FASE_FINALIZADA.includes(evento.status);
  // Histórico do evento só é visível para quem trabalha na organização
  // proprietária da plataforma (id 1) — o backend já omite evento.historico
  // para os demais, isso só evita mostrar uma seção vazia sem sentido.
  const veHistorico = role === "ADMINISTRADOR" || Number(decoded?.orgId) === 1;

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
      };
      if(role==="CLIENTE"){
        payload.quantidadeConvidados = Number(campos.qtd_conv);
        payload.necessidadeAcessibilidade = campos.necessidadeAcessibilidade
        payload.detalhes = campos.detalhes;
      }
      if (editavelCamposOrganizacao) {
        payload.horarioMontagem = campos.horarioMontagem;
        payload.horarioDesmontagem = campos.horarioDesmontagem;
        payload.observacao = campos.observacao;
      }
      

      


      const atualizado = await apiFetch(`/eventos/${id}`, { token, method: "PUT", body: payload });
      setEvento((prev) => ({ ...prev, ...atualizado }));

      const contratoNovo = gerarContrato({
        evento:atualizado,
        itens:atualizado.itens,
        valorTotal:atualizado.valorProposto,
        emitidoEm: dayjs().format("DD/MM/YYYY HH:mm:ss")
      });
      
      substituirContrato(contratoNovo);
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
      pasta: `contratos/${evento.clienteId}`,
      arquivo:file,
    });
    console.log(file);
    // Chamada real: PUT /eventos/:id (apenas o campo contratoUrl).
    const atualizado = await apiFetch(`/eventos/${id}`, {
      token,
      method: "PUT",
      body: { contratoUrl: url },
    });
    console.log(url);
    setEvento((prev) => ({ ...prev, ...atualizado }));
  };

  // Cliente envia o contrato assinado: RASCUNHO -> AGUARDANDO_APROVACAO.
  const enviarContratoAssinado = async (file) => {
    const url = await uploadArquivoPublico({
      token,
      bucket: CONTRATOS_BUCKET,
      pasta: `contratos-assinados/${evento.id}`,
      arquivo:file,
    });
    await atualizarStatus("AGUARDANDO_APROVACAO", {
      contratoAssinadoUrl: url,
      contratoAceitoEm: dayjs().format("DD/MM/YYYY HH:mm:ss"),
    });
    setSucesso("Contrato assinado enviado. Aguardando confirmação da organização.");
  };

  // Organizador/Administrador confirma a assinatura: AGUARDANDO_APROVACAO -> CONTRATADO.
  const confirmarAssinatura = () =>
    atualizarStatus("CONTRATADO").then(() => setSucesso("Assinatura confirmada. Evento contratado."));

  // Organizador/Administrador invalida a assinatura enviada pelo cliente:
  // AGUARDANDO_APROVACAO -> RASCUNHO. O cliente precisa enviar o contrato
  // assinado novamente antes que a organização possa confirmar de novo.
  const invalidarAssinatura = () => {
    if (
      !window.confirm(
        "Tem certeza que deseja invalidar a assinatura? O evento volta para rascunho e o cliente precisará enviar o contrato assinado novamente."
      )
    ) {
      return;
    }
    atualizarStatus("RASCUNHO", { contratoAssinadoUrl: null, contratoAceitoEm: null }).then(() =>
      setSucesso("Assinatura invalidada. O evento voltou para rascunho.")
    );
  };

  // Cliente cancela o envio do contrato assinado: remove a URL enviada e
  // volta o evento para RASCUNHO, permitindo reenviar depois.
  const cancelarEnvioContrato = () => {
    if (
      !window.confirm(
        "Tem certeza que deseja cancelar o envio do contrato assinado? Você poderá enviá-lo novamente depois."
      )
    ) {
      return;
    }
    atualizarStatus("RASCUNHO", { contratoAssinadoUrl: null, contratoAceitoEm: null }).then(() =>
      setSucesso("Envio do contrato assinado cancelado.")
    );
  };

  // Organizador aprova o cronograma e inicia a execução: EM_PLANEJAMENTO -> EM_EXECUCAO.
  const aprovarCronograma = () =>
    atualizarStatus("EM_EXECUCAO").then(() => setSucesso("Cronograma aprovado. Evento em execução."));

  // Cancelamento é sempre iniciativa do cliente, a partir de qualquer fase não finalizada.
  const cancelarEvento = () => {
    if (!window.confirm("Tem certeza que deseja cancelar este evento? Essa ação não pode ser desfeita.")) {
      return;
    }
    atualizarStatus("CANCELADO").then(() => setSucesso("Evento cancelado."));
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
          <div className="flex items-center gap-3">
            <StatusBadge status={evento.status} />
            
          </div>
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
              <label className="text-sm font-medium">Qtd. convidados</label>
              <input
                type="number"
                disabled={role!=="CLIENTE"}
                value={campos.qtd_conv}
                onChange={atualizarCampo("qtd_conv")}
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
              <label className="text-sm font-medium">Detalhes do evento</label>
              <textarea
                rows={3}
                disabled={!(editavelCamposBasicos && role === "CLIENTE")}
                value={campos.detalhes}
                onChange={atualizarCampo("detalhes")}
                className={inputCls}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium">Observação</label>
              <textarea
                rows={3}
                disabled={!editavelCamposOrganizacao}
                value={campos.observacao}
                onChange={atualizarCampo("observacao")}
                className={inputCls}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium">Acessibilidade</label>
              <textarea
                rows={3}
                disabled={!editavelCamposBasicos}
                value={campos.necessidadeAcessibilidade}
                onChange={atualizarCampo("necessidadeAcessibilidade")}
                className={inputCls}
              />
            </div>
          </div>

          {(PODE_EDITAR_ORGANIZACAO.includes(role) || evento.contratoUrl) && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <label className="text-sm font-medium">Contrato</label>
              <div className="flex flex-wrap items-center gap-3">
                {contratoParaVisualizar && (
                  <button
                    onClick={()=>visualizarContrato(contratoParaVisualizar)}
                    type="button"
                    className="text-amber-700 bg-amber-200 text-sm cursor-pointer border rounded-sm border-black px-3 py-1.5"
                  >
                    {contratoAssinadoDisponivel ? "Ver contrato assinado" : "Ver contrato atual"}
                  </button>
                )}
                {editavelCamposOrganizacao && (
                  <ComprovanteUpload
                    label={evento.contratoUrl ? "Substituir contrato" : "Enviar contrato"}
                    formatosAceitos={["application/pdf", "text/html"]}
                    accept=".pdf,.html"
                    onUpload={substituirContrato}
                  />
                )}
                {podeAssinarContrato && (
                  <ComprovanteUpload
                    label={evento.contratoAssinadoUrl ? "Substituir contrato assinado" : "Enviar contrato assinado"}
                    formatosAceitos={["application/pdf", "text/html", "image/png", "image/jpeg", "image/webp"]}
                    accept=".pdf,.html,.png,.jpg,.jpeg,.webp"
                    disabled={transicionando}
                    onUpload={enviarContratoAssinado}
                  />
                )}
                {podeCancelarEnvioContrato && (
                  <button
                    type="button"
                    onClick={cancelarEnvioContrato}
                    disabled={transicionando}
                    className="text-sm text-red-600 border border-red-200 bg-red-50 rounded-lg px-3 py-1.5 hover:bg-red-100 disabled:opacity-50"
                  >
                    Cancelar envio do contrato assinado
                  </button>
                )}
              </div>
              {podeAssinarContrato && (
                <p className="text-xs text-gray-500 mt-1">
                  {evento.contratoAssinadoUrl
                    ? "Você pode enviar outro arquivo para substituir o contrato assinado, ou cancelar o envio, enquanto a organização não confirmar."
                    : "Envie o arquivo do contrato assinado. O evento aguardará a confirmação da organização."}
                </p>
              )}
              {podeConfirmarAssinatura && (
                <div className="pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      disabled={transicionando}
                      onClick={confirmarAssinatura}
                      className="bg-amber-600 text-white hover:bg-amber-700"
                    >
                      Confirmar assinatura do cliente
                    </Button>
                    <button
                      type="button"
                      onClick={invalidarAssinatura}
                      disabled={transicionando}
                      className="text-sm text-red-600 border border-red-200 bg-red-50 rounded-lg px-3 py-1.5 hover:bg-red-100 disabled:opacity-50"
                    >
                      Invalidar assinatura
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Confirme para efetivar a contratação, ou invalide para que o cliente envie o contrato assinado novamente.
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <h3 className="text-sm font-semibold text-slate-700">Itens do evento</h3>
            <ItensEventoEditor
              eventoId={evento.id}
              token={token}
              role={role}
              itens={evento.itens ?? []}
              editable={editavelCamposBasicos}
              qtdConvidados={evento.qtdConvidados??campos.qtd_conv}
              onItensChange={(itens) => setEvento((prev) => ({ ...prev, itens }))}
            />
          </div>
          <div className="flex">
            {podeCancelar && (
            <div className=" justify-start border-t border-slate-100 pt-4">
              <Button
                type="button"
                disabled={transicionando}
                onClick={cancelarEvento}
                className="text-sm text-red-600 flex justify-end  border-red-200 bg-red-50 rounded-lg px-3 py-1.5 hover:bg-red-100 disabled:opacity-50"
              >
                Cancelar evento
              </Button>
            </div>
            
            )}
          {editavelCamposBasicos && (
            <div className="border-t border-slate-100 pt-4 ml-145">
              <Button
                type="button"
                disabled={salvando}
                onClick={salvarAlteracoes}
                className="bg-amber-600 text-white hover:bg-amber-700 "
              >
                {salvando ? "Salvando..." : "Salvar alterações"}
              </Button>
            </div>
          )}
          
            </div>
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
              {podeAprovarCronograma && (
                <Button
                  type="button"
                  disabled={transicionando}
                  onClick={aprovarCronograma}
                  className="bg-amber-600 text-white hover:bg-amber-700"
                >
                  Aprovar cronograma e iniciar execução
                </Button>
              )}
            </div>

            {criandoCronograma ? (
              <CriarCronogramaForm
                eventoId={evento.id}
                token={token}
                onCancelar={() => setCriandoCronograma(false)}
                onCriado={async () => {
                  // Criar o cronograma efetiva a contratação: CONTRATADO -> EM_PLANEJAMENTO.
                  if (evento.status === "CONTRATADO") {
                    await atualizarStatus("EM_PLANEJAMENTO").catch(() => {});
                  }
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
                canEdit={editavelPorStatus && evento.status === "EM_EXECUCAO"}
                podeEditarCronograma={podeEditarCronograma}
                documentos={evento.documentos ?? []}
                onTarefaAtualizada={() => carregarEvento()}
              />
            ) : (
              <p className="text-sm text-gray-500">Cronograma ainda não criado.</p>
            )}
          </section>
        )}

        {/* {mostrarAcompanhamento && (
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-800">Comprovantes</h2>
            <ComprovantesList documentos={evento.documentos ?? []} role={role} userId={userId} />
          </section>
        )} */}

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

        {veHistorico && (
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
            <HistoricoEvento historico={evento.historico} />
          </section>
        )}
      </div>
    </div>
  );
}
