import { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { AuthContext } from "#hooks/useAuth.jsx";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { ACEITAM_ADITIVO, CANCELAMENTO_DIRETO, FASES, FASE_EXECUCAO, FASE_FINALIZADA, getFase, canEditEvento, ehAjusteDeParcela, dadosDoItemDeParcela, ehDevolucao, nomeMetodoPagamento, parcelaDoAjuste } from "#lib/eventoFase.js";
import { StatusBadge } from "#components/eventos/StatusBadge.jsx";
import { ItensEventoEditor } from "#components/eventos/ItensEventoEditor.jsx";
import { CronogramaView, NovaTarefaForm, buscarFuncionarios } from "#components/eventos/CronogramaView.jsx";
import { ComprovantesList } from "#components/eventos/ComprovantesList.jsx";
import { HistoricoEvento } from "#components/eventos/HistoricoEvento.jsx";
import { ListaPagamentos } from "#components/eventos/ListaPagamentos.jsx";
import { ConfirmarModal } from "#components/eventos/ConfirmarModal.jsx";
import { SolicitarPagamentoModal } from "#components/eventos/SolicitarPagamentoModal.jsx";
import { ComprovanteUpload } from "#components/eventos/ComprovanteUpload.jsx";
import { CartaoCreditoModal } from "#components/eventos/CartaoCreditoModal.jsx";
import { EscolhaQuandoPagar, METODOS_DISPONIVEIS } from "#components/eventos/DetalhePagamentoModal.jsx";
import gerarContrato from "../Cliente/gerarContrato";
import gerarAditivo, { resumirAditivo } from "../Cliente/gerarAditivo";
import { LOCAIS_PREDEFINIDOS } from "#lib/locais.js";
import { abrirArquivoComoBlob } from "#lib/supabaseStorage.js";
const CONTRATOS_BUCKET = "Contrato";
const inputCls =
  "w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-500";

const PODE_EDITAR_BASICO = ["CLIENTE", "ADMINISTRADOR"];
const PODE_EDITAR_ORGANIZACAO = ["ADMINISTRADOR"];
const PODE_GERENCIAR_CRONOGRAMA = ["ADMINISTRADOR"];


export function DetalheEvento() {
  const { id } = useParams();
  const { token, decoded } = useContext(AuthContext);
  const navigate = useNavigate();
  const role = decoded?.cargo;
  const userId = Number(decoded?.sub);

  const [evento, setEvento] = useState(null);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [campos, setCampos] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [criandoCronograma, setCriandoCronograma] = useState(false);
  const [funcionarios, setFuncionarios] = useState([]);
  const [transicionando, setTransicionando] = useState(false);
  // Janela "Sim" / "Não" para cancelar o aditivo pendente.
  const [confirmandoCancelarAditivo, setConfirmandoCancelarAditivo] = useState(false);
  const [cartaoAdministrador, setCartaoAdministrador] = useState(null);
  const [gerandoContrato, setGerandoContrato] = useState(false);
  // Ao gerar a devolução ao cliente, o administrador escolhe as parcelas e a forma de pagamento.
  const [escolhendoDevolucao, setEscolhendoDevolucao] = useState(false);
  const [devolucaoParcelas, setDevolucaoParcelas] = useState("1");
  const [devolucaoMetodo, setDevolucaoMetodo] = useState("");
  // Devolução no cartão: pagar na hora ou deixar em pagamento automático (cobrado em cada vencimento).
  const [devolucaoPagarAgora, setDevolucaoPagarAgora] = useState(false);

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

  const visualizarContrato = (url) =>
    abrirArquivoComoBlob(url).catch((err) => setErro(err.message || "Erro ao abrir o contrato."));

  // Atualiza os dados do evento sem tela de carregamento, mantendo a página como está
  const carregarEvento = async () => {

    return await apiFetch(`/eventos/${id}`, { token })
      .then((data) => {
        setEvento(data);
        setCampos({
          nome: data.nome ?? "",
          local: data.local ?? "",
          // Com mudança de convidados num aditivo pendente, o campo mostra o número do aditivo.
          qtd_conv:
            (data.aditivos ?? []).find((a) => !a.confirmadoEm)?.quantidadeConvidadosNova ??
            data.quantidadeConvidados ??
            "",
          dataEvento: (data.dataEvento ?? "").includes("/")
            ? data.dataEvento.split("/").reverse().join("-")
            : (data.dataEvento ?? ""),
          horarioInicio: data.horarioInicio ?? "",
          horarioTermino: data.horarioTermino ?? "",
          detalhes: data.detalhes ?? "",
          necessidadeAcessibilidade: data.necessidadeAcessibilidade ?? "",
          horarioMontagem: data.horarioMontagem ?? "",
          horarioDesmontagem: data.horarioDesmontagem ?? "",
        });
      })
      .catch((e) => setErro(e.message || "Erro ao carregar o evento"));
  };

  useEffect(() => {
    if (!id || !token) return;
    carregarEvento();
  }, [id, token]);

  useEffect(() => {
    // Recarrega após uma mudança de status (o carregamento inicial fica com o efeito acima)
    if (!evento || transicionando) return;
    carregarEvento();
  }, [transicionando]);

  // Cartão salvo na conta do administrador, usado para pagar as devoluções aos clientes.
  useEffect(() => {
    if (!token || role !== "ADMINISTRADOR") return;
    apiFetch("/pagamentos/administrador/cartao", { token })
      .then((data) => setCartaoAdministrador(data?.cartao ?? null))
      .catch(() => setCartaoAdministrador(null));
  }, [token, role]);

  useEffect(() => {
    if (!criandoCronograma) return;
    buscarFuncionarios(token).then(setFuncionarios);
  }, [criandoCronograma, token]);
  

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
  // Itens só mudam livremente no rascunho (depois, por aditivo).
  const itensEditaveis = editavelPorStatus && evento.status === "RASCUNHO" && PODE_EDITAR_BASICO.includes(role);
  // O cliente e o administrador editam os dados do evento em qualquer fase; os itens, só no rascunho (depois, por aditivo).
  const editavelCamposBasicos = PODE_EDITAR_BASICO.includes(role) || itensEditaveis;
  const podeGerarContrato = PODE_EDITAR_ORGANIZACAO.includes(role) && evento.status === "RASCUNHO";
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

  const podeEditarCronograma =
    editavelPorStatus && fase === FASES.EXECUCAO && PODE_GERENCIAR_CRONOGRAMA.includes(role);
  const podeSolicitarPagamento =
    editavelPorStatus &&
    fase === FASES.EXECUCAO &&
    role === "ADMINISTRADOR";
  const clientePodePagar = editavelPorStatus && fase === FASES.EXECUCAO && role === "CLIENTE";
  const pagamentosEvento = evento.pagamentos ?? [];
  // As devoluções são pagas pela organização ao cliente e ficam fora do que o cliente pagou ou deve.
  const somaDosPagamentos = (status, devolucao = false) =>
    pagamentosEvento
      .filter((p) => status.includes(p.status) && ehDevolucao(p) === devolucao)
      .reduce((acc, p) => acc + Number(p.valor), 0);
  const totalPago = somaDosPagamentos(["PAGO"]);
  const totalEmAberto = somaDosPagamentos(["PENDENTE", "ATRASADO", "PAGAMENTO_AUTOMATICO"]);
  // Comprovante de Pix ou boleto enviado, esperando a decisão do administrador: ainda não conta como pago.
  const totalEmAnalise = somaDosPagamentos(["AGUARDANDO_CONFIRMACAO"]);
  const totalDevolvido = somaDosPagamentos(["PAGO"], true);
  const devolucaoPendente = somaDosPagamentos(["PENDENTE", "ATRASADO"], true);
  const veValorTotal = ["ADMINISTRADOR", "CLIENTE"].includes(role);
  const temPagamentoAutomatico = pagamentosEvento.some((p) => p.status === "PAGAMENTO_AUTOMATICO" && !ehDevolucao(p));
  const gerenciaCartaoAdministrador = role === "ADMINISTRADOR" && pagamentosEvento.some(ehDevolucao);
  const podeInserirCartao = clientePodePagar;
  const podeRemoverCartao = clientePodePagar && (Boolean(evento.cartao) || temPagamentoAutomatico);

  const podeAssinarContrato =
    role === "CLIENTE" &&
    ["RASCUNHO", "AGUARDANDO_APROVACAO"].includes(evento.status) &&
    Boolean(evento.contratoUrl);
  const podeCancelarEnvioContrato =
    role === "CLIENTE" && fase === FASES.PROPOSTA && Boolean(evento.contratoAssinadoUrl);
  const podeConfirmarAssinatura =
    PODE_EDITAR_ORGANIZACAO.includes(role) && evento.status === "AGUARDANDO_APROVACAO";
  const contratoAssinadoDisponivel = Boolean(evento.contratoAssinadoUrl);
  const contratoParaVisualizar = contratoAssinadoDisponivel ? evento.contratoAssinadoUrl : evento.contratoUrl;
  const eventoAtivo = !FASE_FINALIZADA.includes(evento.status);
  const cancelamentoPendente = eventoAtivo && Boolean(evento.cancelamentoSolicitadoEm);
  // Só no rascunho o cliente cancela na hora; depois disso ele pede e a organização decide.
  const podeCancelar = role === "CLIENTE" && eventoAtivo && CANCELAMENTO_DIRETO.includes(evento.status);
  const podeSolicitarCancelamento =
    role === "CLIENTE" && eventoAtivo && !CANCELAMENTO_DIRETO.includes(evento.status) && !cancelamentoPendente;
  const podeResponderCancelamento = role === "ADMINISTRADOR" && cancelamentoPendente;

  const aditivos = evento.aditivos ?? [];
  const aditivoPendente = aditivos.find((a) => !a.confirmadoEm);
  // Mudanças de valor de parcela que já estão no aditivo pendente (já valem; o aditivo espera a assinatura do cliente).
  const ajustesPendentes = (evento.itens ?? [])
    .filter((i) => aditivoPendente && i.aditivoId === aditivoPendente.id && ehAjusteDeParcela(i) && Number(i.total) !== 0)
    .map((i) => ({ pagamentoId: parcelaDoAjuste(i), diferenca: Number(i.total) }));
  // Enquanto o aditivo aguarda assinatura, o andamento do evento segue o status de antes dele.
  const statusBase =
    evento.status === "AGUARDANDO_ADITIVO" ? aditivoPendente?.statusAnterior ?? evento.status : evento.status;
  // Depois da contratação, o cliente e o administrador incluem serviços por aditivo (o administrador só desfaz o que entrou no pendente).
  const modoAditivo =
    PODE_EDITAR_BASICO.includes(role) &&
    (ACEITAM_ADITIVO.includes(evento.status) ||
      (evento.status === "AGUARDANDO_ADITIVO" && Boolean(aditivoPendente) && !aditivoPendente.assinadoUrl));
  // Valor contratado: os serviços do evento, já com os aditivos confirmados (o pendente ainda não conta).
  const valorTotalEvento = (evento.itens ?? [])
    // Os ajustes de valor de parcela já valem (a parcela e o total mudam na hora), mesmo esperando a assinatura.
    .filter((i) => !aditivoPendente || i.aditivoId !== aditivoPendente.id || ehAjusteDeParcela(i))
    .reduce((acc, i) => acc + Number(i.total), 0);
  // Evento cancelado: nada mais é devido, então tudo o que o cliente pagou volta para ele.
  const eventoCancelado = evento.status === "CANCELADO";
  const valorContratado = eventoCancelado ? 0 : valorTotalEvento;
  // Pago a mais que ainda não virou uma linha de devolução (ex.: aditivos confirmados antes dela existir).
  const valorADevolver = Number((totalPago - totalDevolvido - devolucaoPendente - valorContratado).toFixed(2));
  // Cliente já pagou todo o valor, mas ainda há parcelas em aberto ou valor pago a mais sem devolução;
  // no evento cancelado, só quando há valor pago para devolver.
  const podeAcertarPagamentos =
    role === "ADMINISTRADOR" &&
    valorADevolver >= 0 &&
    (eventoCancelado ? valorADevolver > 0 : totalEmAberto > 0 || valorADevolver > 0);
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
        local: campos.local,
        dataEvento: campos.dataEvento.split("-").reverse().join("/"),
        horarioInicio: campos.horarioInicio,
        horarioTermino: campos.horarioTermino,
      };
      payload.quantidadeConvidados = Number(campos.qtd_conv);
      payload.necessidadeAcessibilidade = campos.necessidadeAcessibilidade;
      payload.detalhes = campos.detalhes;
      if (editavelCamposOrganizacao) {
        payload.horarioMontagem = campos.horarioMontagem;
        payload.horarioDesmontagem = campos.horarioDesmontagem;
      }
      

      


      const atualizado = await apiFetch(`/eventos/${id}`, { token, method: "PUT", body: payload });
      setEvento((prev) => ({ ...prev, ...atualizado }));
      // Na execução, mudar os convidados com itens por pessoa gera/atualiza o aditivo: gera o documento de novo.
      // (também ao voltar ao número original, que tira a mudança do aditivo).
      const convidadosNoAditivo = aditivoPendente?.quantidadeConvidadosNova != null;
      if (
        FASE_EXECUCAO.includes(evento.status) &&
        (convidadosNoAditivo || Number(campos.qtd_conv) !== Number(evento.quantidadeConvidados))
      ) {
        await atualizarAditivo();
        return;
      }
      // O contrato não muda sozinho: a organização o atualiza pelo botão "Atualizar contrato".
      recarregarPagamentos();
      setSucesso(
        evento.contratoUrl && evento.status === "RASCUNHO"
          ? "Alterações salvas. O contrato será atualizado pela organização."
          : "Alterações salvas com sucesso."
      );
    } catch (err) {
      setErro(err.message || "Erro ao salvar alterações.");
    } finally {
      setSalvando(false);
    }
  };

  // O administrador gera o contrato com os dados atuais do evento; ele fica salvo até ser atualizado de novo.
  const gerarOuAtualizarContrato = async () => {
    setErro("");
    setSucesso("");
    setGerandoContrato(true);
    try {
      const atual = await apiFetch(`/eventos/${id}`, { token });
      const itens = (atual.itens ?? []).map((i) => ({ ...i, valorTotal: i.total }));
      const html = await gerarContrato({
        evento: atual,
        itens,
        valorTotal: itens.reduce((acc, i) => acc + Number(i.total), 0),
        emitidoEm: dayjs().format("DD/MM/YYYY HH:mm:ss"),
      });
      const atualizado = await apiFetch(`/eventos/${id}/contrato`, { token, method: "PUT", body: { html } });
      setEvento((prev) => ({ ...prev, ...atualizado }));
      setSucesso(atual.contratoUrl ? "Contrato atualizado." : "Contrato gerado. O cliente já pode assiná-lo.");
    } catch (err) {
      setErro(err.message || "Erro ao gerar o contrato.");
    } finally {
      setGerandoContrato(false);
    }
  };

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

  const confirmarAssinatura = () =>
    atualizarStatus("CONTRATADO").then(() => setSucesso("Assinatura confirmada. Evento contratado."));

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

  // A cada serviço incluído ou removido, ou mudança nas parcelas, o aditivo pendente é gerado de novo.
  const atualizarAditivo = async (parcelas) => {
    setErro("");
    setSucesso("");
    try {
      const atual = await apiFetch(`/eventos/${id}`, { token });
      const pendente = (atual.aditivos ?? []).find((a) => !a.confirmadoEm);
      // Com o aditivo assinado enviado, o documento não muda mais (só recarrega a tela).
      if (pendente && !pendente.assinadoUrl) {
        const parcelasAditivo = parcelas ?? pendente.parcelas;
        const documento = gerarAditivo({
          evento: atual,
          aditivo: { ...pendente, parcelas: parcelasAditivo },
          emitidoEm: dayjs().format("DD/MM/YYYY HH:mm:ss"),
        });
        // O backend sobe o documento para o Storage com a chave de serviço (vale para cliente e administrador).
        await apiFetch(`/aditivos/${pendente.id}/documento`, {
          token,
          method: "PUT",
          body: { html: documento, parcelas: parcelasAditivo },
        });
        setSucesso(
          role === "CLIENTE"
            ? `Aditivo nº ${pendente.numero} atualizado. Assine e envie o aditivo para a organização confirmar.`
            : `Aditivo nº ${pendente.numero} atualizado. O cliente precisa assinar e enviar o aditivo.`
        );
      }
    } catch (err) {
      setErro(err.message || "Erro ao gerar o aditivo.");
    }
    await carregarEvento();
  };

  const alterarParcelasAditivo = (campo) => {
    const parcelas = Number(campo.value);
    if (!Number.isInteger(parcelas) || parcelas < 1) {
      setErro("Informe um número inteiro de parcelas, a partir de 1.");
      campo.value = aditivoPendente.parcelas;
      return;
    }
    if (parcelas !== aditivoPendente.parcelas) atualizarAditivo(parcelas);
  };

  const acaoAditivo = async (requisicao, mensagem) => {
    setErro("");
    setSucesso("");
    setTransicionando(true);
    try {
      await requisicao();
      setSucesso(mensagem);
    } catch (err) {
      setErro(err.message || "Erro ao atualizar o aditivo.");
    } finally {
      setTransicionando(false);
    }
  };

  const enviarAditivoAssinado = async (file) => {
    const url = await uploadArquivoPublico({
      token,
      bucket: CONTRATOS_BUCKET,
      pasta: `aditivos-assinados/${evento.id}`,
      arquivo: file,
    });
    await acaoAditivo(
      () => apiFetch(`/aditivos/${aditivoPendente.id}/assinatura`, { token, method: "PUT", body: { assinadoUrl: url } }),
      "Aditivo assinado enviado. Aguardando confirmação da organização."
    );
  };

  const cancelarEnvioAditivo = () => {
    if (
      !window.confirm(
        "Tem certeza que deseja cancelar o envio do aditivo assinado? Você poderá enviá-lo novamente depois."
      )
    ) {
      return;
    }
    acaoAditivo(
      () => apiFetch(`/aditivos/${aditivoPendente.id}/assinatura`, { token, method: "DELETE" }),
      "Envio do aditivo assinado cancelado."
    );
  };

  const confirmarAssinaturaAditivo = () =>
    acaoAditivo(
      () => apiFetch(`/aditivos/${aditivoPendente.id}/confirmar`, { token, method: "POST" }),
      "Assinatura do aditivo confirmada. A parcela do aditivo foi adicionada aos pagamentos."
    );

  const invalidarAssinaturaAditivo = () => {
    if (
      !window.confirm(
        "Tem certeza que deseja invalidar a assinatura do aditivo? O cliente precisará enviar o aditivo assinado novamente."
      )
    ) {
      return;
    }
    acaoAditivo(
      () => apiFetch(`/aditivos/${aditivoPendente.id}/assinatura`, { token, method: "DELETE" }),
      "Assinatura do aditivo invalidada."
    );
  };

  // Cancela o aditivo pendente (ainda sem assinatura enviada): desfaz o que ele já aplicou e devolve o evento ao status de antes.
  const cancelarAditivo = () => setConfirmandoCancelarAditivo(true);
  const confirmarCancelamentoDoAditivo = () => {
    setConfirmandoCancelarAditivo(false);
    acaoAditivo(
      () => apiFetch(`/aditivos/${aditivoPendente.id}`, { token, method: "DELETE" }),
      "Aditivo cancelado. O que ele tinha mudado voltou ao que era."
    );
  };

  const parcelasDaDevolucao = Number(devolucaoParcelas);
  const parcelasDaDevolucaoValidas =
    Number.isInteger(parcelasDaDevolucao) && parcelasDaDevolucao >= 1 && parcelasDaDevolucao <= 60;

  const acertarPagamentos = async () => {
    const comDevolucao = valorADevolver > 0;
    // Com valor a devolver, o administrador escolhe antes as parcelas e a forma de pagamento.
    if (comDevolucao && !escolhendoDevolucao) {
      setEscolhendoDevolucao(true);
      return;
    }
    if (comDevolucao && !parcelasDaDevolucaoValidas) {
      setErro("Informe um número inteiro de parcelas, de 1 a 60.");
      return;
    }
    const noCartao = comDevolucao && devolucaoMetodo === "Cartão";
    if (noCartao && !cartaoAdministrador) {
      setErro("Salve o seu cartão para fazer a devolução no cartão.");
      return;
    }
    const quandoNoCartao = devolucaoPagarAgora ? "pagando agora" : "em pagamento automático no vencimento";
    const detalhes = comDevolucao
      ? ` em ${parcelasDaDevolucao} parcela${parcelasDaDevolucao > 1 ? "s" : ""}${
          devolucaoMetodo
            ? ` (${nomeMetodoPagamento(devolucaoMetodo)}${noCartao ? `, cartão final ${cartaoAdministrador.final}, ${quandoNoCartao}` : ""})`
            : ""
        }`
      : "";
    const devolucao = comDevolucao ? ` e criar a devolução de R$ ${valorADevolver.toFixed(2)} ao cliente${detalhes}` : "";
    const pergunta = eventoCancelado
      ? `O evento foi cancelado. Excluir as parcelas em aberto${devolucao}?`
      : `O cliente já pagou todo o valor do evento. Excluir as parcelas em aberto${devolucao}?`;
    if (!window.confirm(pergunta)) {
      return;
    }
    const jaExistentes = new Set(pagamentosEvento.map((p) => p.id));
    await acaoAditivo(
      async () => {
        const pagamentos = await apiFetch(`/aditivos/evento/${evento.id}/acertar-pagamentos`, {
          token,
          method: "POST",
          body: comDevolucao ? { parcelas: parcelasDaDevolucao, metodo: devolucaoMetodo || undefined } : undefined,
        });
        // No cartão, cada parcela da devolução já sai paga ou agendada no cartão salvo do administrador.
        if (!noCartao) return;
        for (const nova of (pagamentos ?? []).filter((p) => ehDevolucao(p) && !jaExistentes.has(p.id))) {
          await apiFetch(`/pagamentos/${nova.id}/cartao-salvo`, {
            token,
            method: "PUT",
            body: { pagarAgora: devolucaoPagarAgora },
          });
        }
      },
      !comDevolucao
        ? "Parcelas em aberto excluídas."
        : noCartao
          ? devolucaoPagarAgora
            ? "Parcelas em aberto excluídas e devolução ao cliente paga no seu cartão."
            : "Parcelas em aberto excluídas e devolução ao cliente agendada no seu cartão (pagamento automático no vencimento)."
          : "Parcelas em aberto excluídas e devolução ao cliente criada nos pagamentos."
    );
    setEscolhendoDevolucao(false);
    setDevolucaoParcelas("1");
    setDevolucaoMetodo("");
    setDevolucaoPagarAgora(false);
  };

  const aprovarCronograma = () =>
    atualizarStatus("EM_EXECUCAO").then(() => setSucesso("Cronograma aprovado. Evento em execução."));

  const substituirPagamentos = (pagamentos) => setEvento((prev) => ({ ...prev, pagamentos }));

  // Em rascunho, o backend redistribui o total dos itens nas parcelas de "Despesas iniciais do evento"
  const recarregarPagamentos = () =>
    apiFetch(`/pagamentos/evento/${id}`, { token })
      .then(substituirPagamentos)
      .catch((err) => setErro(err.message || "Erro ao atualizar os pagamentos."));
  const atualizarCartaoSalvo = (cartao) => setEvento((prev) => ({ ...prev, cartao }));

  const removerCartaoAdministrador = async () => {
    if (
      !window.confirm(
        "Deseja remover o seu cartão? As devoluções agendadas nele voltarão para pendente e os dados do cartão serão apagados."
      )
    ) {
      return;
    }
    setErro("");
    setSucesso("");
    try {
      await apiFetch("/pagamentos/administrador/cartao", { token, method: "DELETE" });
      setCartaoAdministrador(null);
      recarregarPagamentos();
      setSucesso("Seu cartão foi removido.");
    } catch (err) {
      setErro(err.message || "Erro ao remover o seu cartão.");
    }
  };

  const removerCartao = async () => {
    if (
      !window.confirm(
        "Deseja remover o cartão de crédito? Todas as parcelas em pagamento automático voltarão para pendente e os dados do cartão serão apagados."
      )
    ) {
      return;
    }
    setErro("");
    setSucesso("");
    try {
      const pagamentos = await apiFetch(`/pagamentos/evento/${id}/cartao`, { token, method: "DELETE" });
      substituirPagamentos(pagamentos);
      atualizarCartaoSalvo(null);
      setSucesso("Cartão removido. Escolha a forma de pagamento de cada parcela.");
    } catch (err) {
      setErro(err.message || "Erro ao remover o cartão de crédito.");
    }
  };

  const cancelarEvento = () => {
    if (!window.confirm("Tem certeza que deseja cancelar este evento? Essa ação não pode ser desfeita.")) {
      return;
    }
    atualizarStatus("CANCELADO").then(() => setSucesso("Evento cancelado."));
  };

  const responderAoCancelamento = async (caminho, body, mensagem) => {
    setErro("");
    setSucesso("");
    setTransicionando(true);
    try {
      const atualizado = await apiFetch(`/eventos/${id}/cancelamento${caminho}`, { token, method: "POST", body });
      setEvento((prev) => ({ ...prev, ...atualizado }));
      setSucesso(mensagem);
    } catch (err) {
      setErro(err.message || "Erro ao atualizar o pedido de cancelamento.");
    } finally {
      setTransicionando(false);
    }
  };

  const solicitarCancelamento = () => {
    const motivo = window.prompt(
      "Explique por que quer cancelar o evento. A organização vai analisar o pedido, e o evento só é cancelado se ela aprovar."
    );
    if (motivo === null) return;
    if (motivo.trim().length < 3) {
      setErro("Informe o motivo do cancelamento.");
      return;
    }
    responderAoCancelamento("", { motivo: motivo.trim() }, "Pedido de cancelamento enviado. Aguarde a resposta da organização.");
  };

  const aprovarCancelamento = () => {
    if (!window.confirm("Aprovar o cancelamento? O evento será cancelado e essa ação não pode ser desfeita.")) return;
    responderAoCancelamento("/aprovar", undefined, "Cancelamento aprovado. O evento foi cancelado.");
  };

  const recusarCancelamento = () => {
    const motivo = window.prompt("Quer explicar a recusa para o cliente? (opcional)");
    if (motivo === null) return;
    responderAoCancelamento("/recusar", { motivo: motivo.trim() }, "Pedido recusado. O evento segue normalmente.");
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="cursor-pointer text-sm text-slate-500 hover:text-slate-700"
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
        {cancelamentoPendente && (
          <div className="bg-amber-50 text-amber-800 text-sm p-3 rounded-lg border border-amber-200 space-y-2">
            <p>
              {role === "CLIENTE" ? "Você pediu o cancelamento deste evento" : "O cliente pediu o cancelamento deste evento"} em{" "}
              {evento.cancelamentoSolicitadoEm}.
              {role === "CLIENTE" && " Ele só é cancelado se a organização aprovar."}
            </p>
            <p>
              <span className="font-medium">Motivo:</span> {evento.cancelamentoMotivo}
            </p>
            {podeResponderCancelamento && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={transicionando}
                  onClick={aprovarCancelamento}
                  className="cursor-pointer h-8 px-3 text-sm text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  Aprovar cancelamento
                </button>
                <button
                  type="button"
                  disabled={transicionando}
                  onClick={recusarCancelamento}
                  className="cursor-pointer h-8 px-3 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 disabled:opacity-50"
                >
                  Recusar
                </button>
              </div>
            )}
          </div>
        )}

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
                disabled={!(role === "ADMINISTRADOR" || editavelCamposBasicos)}
                value={campos.qtd_conv}
                onChange={atualizarCampo("qtd_conv")}
                className={inputCls}
              />
              {aditivoPendente?.quantidadeConvidadosNova != null && (
                <p className="text-xs text-amber-700">
                  No aditivo nº {aditivoPendente.numero}: {evento.quantidadeConvidados} →{" "}
                  {aditivoPendente.quantidadeConvidadosNova} convidados (vale quando o aditivo for confirmado)
                </p>
              )}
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
            <div className="space-y-2">
              <label className="text-sm font-medium">Local</label>
              <select
                disabled={!editavelCamposBasicos}
                value={campos.local}
                onChange={atualizarCampo("local")}
                className={inputCls}
              >
                {/* Eventos antigos podem ter um local fora da lista atual: ele continua aparecendo. */}
                {[...new Set([...LOCAIS_PREDEFINIDOS, ...(campos.local ? [campos.local] : [])])].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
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
                disabled={!(editavelCamposBasicos)}
                value={campos.detalhes}
                onChange={atualizarCampo("detalhes")}
                className={inputCls}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium">Acessibilidade</label>
              <textarea
                rows={3}
                disabled={!(editavelCamposBasicos )}
                value={campos.necessidadeAcessibilidade}
                onChange={atualizarCampo("necessidadeAcessibilidade")}
                className={inputCls}
              />
            </div>
          </div>

          {(PODE_EDITAR_ORGANIZACAO.includes(role) || evento.contratoUrl || role === "CLIENTE") && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <label className="text-sm font-medium">Contrato</label>
              {!evento.contratoUrl && role === "CLIENTE" && (
                <p className="text-sm text-slate-500">A organização ainda vai gerar o contrato deste evento.</p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                {podeGerarContrato && !contratoAssinadoDisponivel && (
                  <button
                    type="button"
                    onClick={gerarOuAtualizarContrato}
                    disabled={gerandoContrato}
                    className="h-9 px-3 text-sm bg-amber-600 text-white hover:bg-amber-700 cursor-pointer rounded-lg disabled:opacity-50"
                  >
                    {gerandoContrato ? "Gerando..." : evento.contratoUrl ? "Atualizar contrato" : "Gerar contrato"}
                  </button>
                )}
                {contratoParaVisualizar && (
                  <button
                    onClick={()=>visualizarContrato(contratoParaVisualizar)}
                    type="button"
                    className="h-9 px-3 text-amber-700 bg-amber-200 text-base cursor-pointer rounded-lg border border-black"
                  >
                    {contratoAssinadoDisponivel ? "Ver contrato assinado" : "Ver contrato atual"}
                  </button>
                )}
                
                {podeAssinarContrato && (
                  <ComprovanteUpload
                    label={evento.contratoAssinadoUrl ? "Substituir contrato assinado" : "Enviar contrato assinado"}
                    formatosAceitos={["application/pdf", "text/html", "image/png", "image/jpeg", "image/webp"]}
                    accept=".pdf,.html,.png,.jpg,.jpeg,.webp"
                    disabled={transicionando}
                    onUpload={enviarContratoAssinado}
                    fontSize="text-sm"
                    className="bg-white border border-gray-600 py-1 px-1 rounded-lg transition-colors hover:bg-gray-100"
                  />
                )}
                {podeCancelarEnvioContrato && (
                  <button
                    type="button"
                    onClick={cancelarEnvioContrato}
                    disabled={transicionando}
                    className="text-base text-red-600 border border-red-200 bg-red-50 rounded-lg px-3 py-2.5 hover:bg-red-100 cursor-pointer disabled:opacity-50"
                  >
                    Cancelar envio do contrato assinado
                  </button>
                )}
                {podeConfirmarAssinatura && (
                  <>
                    <button
                      type="button"
                      disabled={transicionando}
                      onClick={confirmarAssinatura}
                      className="h-9 px-3 text-sm bg-amber-600 text-white hover:bg-amber-700 cursor-pointer rounded-lg disabled:opacity-50"
                    >
                      Confirmar assinatura do cliente
                    </button>
                    <button
                      type="button"
                      onClick={invalidarAssinatura}
                      disabled={transicionando}
                      className="h-9 px-3 text-sm cursor-pointer text-red-600 border border-red-200 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-50"
                    >
                      Invalidar assinatura
                    </button>
                  </>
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
                <p className="text-xs text-gray-500 mt-1">
                  Confirme para efetivar a contratação, ou invalide para que o cliente envie o contrato assinado novamente.
                </p>
              )}

              {aditivos.map((aditivo) => {
                const pendente = aditivo.id === aditivoPendente?.id;
                const clienteAssina = pendente && role === "CLIENTE";
                const adminConfirma = pendente && PODE_EDITAR_ORGANIZACAO.includes(role);
                const resumo = pendente ? resumirAditivo(evento.itens ?? [], aditivo, evento.quantidadeConvidados) : null;
                // O número de parcelas do aditivo é do cliente: aparece quando há valor a pagar nele ou quando a
                // organização aprovou uma prorrogação (o aditivo nasce nessa hora).
                const prorrogacaoAprovada = (evento.itens ?? []).some(
                  (i) => i.aditivoId === aditivo.id && ehAjusteDeParcela(i) && dadosDoItemDeParcela(i).vencimentoPara
                );
                const pedeParcelas = Boolean(resumo) && (resumo.diferencaServicos > 0 || prorrogacaoAprovada);
                // Mudança de valor de parcela é decisão da organização: só ela cancela o aditivo que a traz.
                const temAjusteDeParcela = (evento.itens ?? []).some(
                  (i) => i.aditivoId === aditivo.id && ehAjusteDeParcela(i) && Number(i.total) !== 0
                );
                return (
                  <div key={aditivo.id} className="space-y-2 pt-3">
                    <label className="text-sm font-medium">Aditivo número {aditivo.numero}</label>
                    {resumo && (
                      <p className="text-sm text-slate-600">
                        Valor dos serviços: R$ {resumo.valorAnterior.toFixed(2)} → R$ {resumo.valorNovo.toFixed(2)} (
                        {resumo.diferenca >= 0 ? "+" : "−"} R$ {Math.abs(resumo.diferenca).toFixed(2)})
                      </p>
                    )}
                    {pedeParcelas && clienteAssina && !aditivo.assinadoUrl ? (
                      <div className="flex w-fit flex-col gap-1">
                        <label htmlFor={`parcelas-aditivo-${aditivo.id}`} className="text-xs text-slate-600">
                          Parcelas
                        </label>
                        <input
                          id={`parcelas-aditivo-${aditivo.id}`}
                          key={`${aditivo.id}-${aditivo.parcelas}`}
                          type="number"
                          min="1"
                          step="1"
                          defaultValue={aditivo.parcelas}
                          disabled={transicionando}
                          onBlur={(e) => alterarParcelasAditivo(e.target)}
                          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                          className="h-8 w-14 rounded-md border border-gray-300 px-2 text-sm"
                        />
                      </div>
                    ) : pedeParcelas && (resumo.diferencaServicos > 0 || clienteAssina) ? (
                      <p className="text-sm text-slate-600">
                        {aditivo.parcelas === 1 ? "Parcela única" : `${aditivo.parcelas} parcelas`}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-3">
                      {(aditivo.assinadoUrl || aditivo.url) && (
                        <button
                          onClick={() => visualizarContrato(aditivo.assinadoUrl || aditivo.url)}
                          type="button"
                          className="h-9 px-3 text-amber-700 bg-amber-200 text-base cursor-pointer rounded-lg border border-black"
                        >
                          {aditivo.assinadoUrl ? "Ver aditivo assinado" : "Ver aditivo"}
                        </button>
                      )}
                      {(clienteAssina || adminConfirma) && !aditivo.url && (
                        <button
                          type="button"
                          onClick={() => atualizarAditivo()}
                          className="h-9 px-3 text-sm bg-amber-600 text-white hover:bg-amber-700 cursor-pointer rounded-lg"
                        >
                          Gerar aditivo
                        </button>
                      )}
                      {(adminConfirma || (clienteAssina && !temAjusteDeParcela)) && !aditivo.assinadoUrl && (
                        <button
                          type="button"
                          onClick={cancelarAditivo}
                          disabled={transicionando}
                          className="h-9 px-3 text-sm cursor-pointer text-red-600 border border-red-200 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-50"
                        >
                          Cancelar aditivo
                        </button>
                      )}
                      {clienteAssina && aditivo.url && (
                        <ComprovanteUpload
                          label={aditivo.assinadoUrl ? "Substituir aditivo assinado" : "Enviar aditivo assinado"}
                          formatosAceitos={["application/pdf", "text/html", "image/png", "image/jpeg", "image/webp"]}
                          accept=".pdf,.html,.png,.jpg,.jpeg,.webp"
                          disabled={transicionando}
                          onUpload={enviarAditivoAssinado}
                          fontSize="text-sm"
                          className="bg-white border border-gray-600 py-1 px-1 rounded-lg transition-colors hover:bg-gray-100"
                        />
                      )}
                      {clienteAssina && aditivo.assinadoUrl && (
                        <button
                          type="button"
                          onClick={cancelarEnvioAditivo}
                          disabled={transicionando}
                          className="text-base text-red-600 border border-red-200 bg-red-50 rounded-lg px-3 py-2.5 hover:bg-red-100 cursor-pointer disabled:opacity-50"
                        >
                          Cancelar envio do aditivo assinado
                        </button>
                      )}
                      {adminConfirma && aditivo.assinadoUrl && (
                        <>
                          <button
                            type="button"
                            disabled={transicionando}
                            onClick={confirmarAssinaturaAditivo}
                            className="h-9 px-3 text-sm bg-amber-600 text-white hover:bg-amber-700 cursor-pointer rounded-lg disabled:opacity-50"
                          >
                            Confirmar assinatura do aditivo
                          </button>
                          <button
                            type="button"
                            onClick={invalidarAssinaturaAditivo}
                            disabled={transicionando}
                            className="h-9 px-3 text-sm cursor-pointer text-red-600 border border-red-200 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-50"
                          >
                            Invalidar assinatura do aditivo
                          </button>
                        </>
                      )}
                    </div>
                    {clienteAssina && temAjusteDeParcela && !aditivo.assinadoUrl && (
                      <p className="text-xs text-gray-500 mt-1">
                        Este aditivo traz uma mudança de valor de parcela feita pela organização.
                      </p>
                    )}
                    {clienteAssina && (
                      <p className="text-xs text-gray-500 mt-1">
                        {aditivo.assinadoUrl
                          ? "Você pode substituir o aditivo assinado, ou cancelar o envio, enquanto a organização não confirmar. Para mudar os serviços do aditivo, cancele o envio."
                          : "Envie o arquivo do aditivo assinado. Até lá, você ainda pode incluir ou remover serviços deste aditivo."}
                      </p>
                    )}
                    {adminConfirma && (
                      <p className="text-xs text-gray-500 mt-1">
                        {aditivo.assinadoUrl
                          ? "Confirme para efetivar o aditivo, ou invalide para que o cliente envie o aditivo assinado novamente."
                          : "Aguardando o cliente enviar o aditivo assinado."}
                      </p>
                    )}
                    {aditivo.confirmadoEm && (
                      <p className="text-xs text-gray-500 mt-1">Assinatura confirmada em {aditivo.confirmadoEm}.</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <h3 className="text-sm font-semibold text-slate-700">Itens do evento</h3>
            <ItensEventoEditor
              eventoId={evento.id}
              token={token}
              role={role}
              itens={evento.itens ?? []}
              editable={itensEditaveis}
              modoAditivo={modoAditivo}
              aditivos={aditivos}
              aditivoPendenteId={aditivoPendente?.id ?? null}
              // Na execução, preço e opções mudam por aditivo: depois de cada mudança, o aditivo é gerado de novo.
              faseDeAditivo={FASE_EXECUCAO.includes(evento.status)}
              alteracoesPendentes={aditivoPendente?.alteracoes ?? []}
              numeroAditivoPendente={aditivoPendente?.numero}
              onAlteracaoAditivo={() => atualizarAditivo()}
              // Mudar opções não altera valores: só atualiza o item, sem recalcular pagamentos nem regerar o aditivo.
              onItemAtualizado={(atualizado) =>
                setEvento((prev) => ({
                  ...prev,
                  itens: (prev.itens ?? []).map((i) => (i.id === atualizado.id ? { ...i, ...atualizado } : i)),
                }))
              }
              qtdConvidados={evento.qtdConvidados??campos.qtd_conv}
              onItensChange={(itens) => {
                setEvento((prev) => ({ ...prev, itens }));
                if (modoAditivo) atualizarAditivo();
                else recarregarPagamentos();
              }}
            />
          </div>
          <div className="flex justify-between border-t border-slate-100 pt-4">
            {podeCancelar ? (
              <button className="inline-flex shrink-0 items-center justify-center border bg-clip-padding font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none h-8 gap-1.5 text-sm cursor-pointer text-red-600 border-red-200 bg-red-50 rounded-lg px-3 py-1.5 hover:bg-red-100 disabled:opacity-50"
                type="button"
                disabled={transicionando}
                onClick={cancelarEvento}
              >
                Cancelar evento
              </button>
            ) : podeSolicitarCancelamento ? (
              <button className="inline-flex shrink-0 items-center justify-center border bg-clip-padding font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none h-8 gap-1.5 text-sm cursor-pointer text-red-600 border-red-200 bg-red-50 rounded-lg px-3 py-1.5 hover:bg-red-100 disabled:opacity-50"
                type="button"
                disabled={transicionando}
                onClick={solicitarCancelamento}
              >
                Solicitar cancelamento
              </button>
            ) : (
              <span />
            )}
            {editavelCamposBasicos && (
              <button className="cursor-pointer inline-flex shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-3 bg-amber-600 text-white hover:bg-amber-700"
                type="button"
                disabled={salvando}
                onClick={salvarAlteracoes}
              >
                {salvando ? "Salvando..." : "Salvar alterações"}
              </button>
            )}
          </div>
        </section>

        {mostrarAcompanhamento && (
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">Cronograma</h2>
              {podeCriarCronograma && !criandoCronograma && (
                <button className="cursor-pointer inline-flex shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-3 bg-amber-600 text-white hover:bg-amber-700"
                  type="button"
                  onClick={() => setCriandoCronograma(true)}
                >
                  Criar cronograma
                </button>
              )}
              {podeAprovarCronograma && (
                <button className="cursor-pointer inline-flex shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-3 bg-amber-600 text-white hover:bg-amber-700"
                  type="button"
                  disabled={transicionando}
                  onClick={aprovarCronograma}
                >
                  Aprovar cronograma e iniciar execução
                </button>
              )}
            </div>

            {criandoCronograma ? (
              <NovaTarefaForm
                eventoId={evento.id}
                token={token}
                funcionarios={funcionarios}
                onCancelar={() => setCriandoCronograma(false)}
                onCriada={async () => {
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
                canEdit={editavelPorStatus && statusBase === "EM_EXECUCAO"}
                podeEditarCronograma={podeEditarCronograma}
                documentos={evento.documentos ?? []}
                onTarefaAtualizada={() => carregarEvento()}
              />
            ) : (
              <p className="text-sm text-gray-500">Cronograma ainda não criado.</p>
            )}
          </section>
        )}

        {veValorTotal && (
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-800">Valor total do evento</h2>
                <p className="text-xs text-gray-500">Serviços contratados, incluindo os aditivos confirmados</p>
              </div>
              <p className="text-2xl font-bold text-slate-800">R$ {valorTotalEvento.toFixed(2)}</p>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Pago: R$ {totalPago.toFixed(2)} · Em aberto: R$ {totalEmAberto.toFixed(2)}
              {totalEmAnalise > 0 && ` · Comprovante em análise: R$ ${totalEmAnalise.toFixed(2)}`}
            </p>
            {devolucaoPendente > 0 && (
              <p className="mt-1 text-sm text-red-600">Devolução ao cliente pendente: R$ {devolucaoPendente.toFixed(2)}</p>
            )}
            {totalDevolvido > 0 && (
              <p className="mt-1 text-sm text-slate-600">Devolvido ao cliente: R$ {totalDevolvido.toFixed(2)}</p>
            )}
            {valorADevolver > 0 && (
              <p className="mt-1 text-sm text-red-600">A devolver ao cliente: R$ {valorADevolver.toFixed(2)}</p>
            )}
            {podeAcertarPagamentos && escolhendoDevolucao && valorADevolver > 0 && (
              <div className="mt-3 flex flex-wrap items-end gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                <div className="space-y-1">
                  <label htmlFor="devolucao-metodo" className="text-xs font-medium text-slate-600">
                    Forma de pagamento
                  </label>
                  <select
                    id="devolucao-metodo"
                    value={devolucaoMetodo}
                    onChange={(e) => setDevolucaoMetodo(e.target.value)}
                    disabled={transicionando}
                    className="block rounded-lg border border-gray-300 bg-white p-2 text-sm"
                  >
                    <option value="">Escolher depois</option>
                    {METODOS_DISPONIVEIS.map((m) => (
                      <option key={m} value={m}>
                        {nomeMetodoPagamento(m)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="devolucao-parcelas" className="text-xs font-medium text-slate-600">
                    Parcelas
                  </label>
                  <input
                    id="devolucao-parcelas"
                    type="number"
                    min="1"
                    max="60"
                    step="1"
                    value={devolucaoParcelas}
                    onChange={(e) => setDevolucaoParcelas(e.target.value)}
                    disabled={transicionando}
                    className="block w-20 rounded-lg border border-gray-300 bg-white p-2 text-sm"
                  />
                </div>
                <p className="text-sm text-slate-600">
                  {parcelasDaDevolucaoValidas
                    ? `${parcelasDaDevolucao}x de R$ ${(valorADevolver / parcelasDaDevolucao).toFixed(2)}, uma por mês, a partir do fim deste mês`
                    : "Informe de 1 a 60 parcelas"}
                </p>
                {devolucaoMetodo === "Cartão" && (
                  <div className="w-full space-y-2">
                    {cartaoAdministrador ? (
                      <>
                        <p className="text-sm text-blue-800">
                          Seu cartão salvo: final {cartaoAdministrador.final} ({cartaoAdministrador.nome})
                        </p>
                        <EscolhaQuandoPagar
                          pagarAgora={devolucaoPagarAgora}
                          onChange={setDevolucaoPagarAgora}
                          disabled={transicionando}
                        />
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-sm text-red-600">Você ainda não tem um cartão salvo para fazer a devolução.</p>
                        <CartaoCreditoModal
                          token={token}
                          rota="/pagamentos/administrador/cartao"
                          aviso="O cartão fica salvo na sua conta para pagar as devoluções aos clientes, na hora ou agendadas."
                          label="Inserir seu cartão"
                          className="h-9 px-3 text-sm bg-amber-600 text-white hover:bg-amber-700 cursor-pointer rounded-lg"
                          onSalvo={(resposta) => setCartaoAdministrador(resposta?.cartao ?? null)}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {podeAcertarPagamentos && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={acertarPagamentos}
                  disabled={transicionando || (escolhendoDevolucao && devolucaoMetodo === "Cartão" && !cartaoAdministrador)}
                  className="h-9 px-3 text-sm bg-amber-600 text-white hover:bg-amber-700 cursor-pointer rounded-lg disabled:opacity-50"
                >
                  {valorADevolver > 0
                    ? escolhendoDevolucao
                      ? "Confirmar devolução"
                      : "Gerar devolução ao cliente"
                    : "Excluir parcelas pendentes"}
                </button>
                {escolhendoDevolucao && valorADevolver > 0 && (
                  <button
                    type="button"
                    onClick={() => setEscolhendoDevolucao(false)}
                    disabled={transicionando}
                    className="h-9 px-3 text-sm text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 cursor-pointer rounded-lg disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                )}
                <p className="text-xs text-gray-500">
                  {eventoCancelado
                    ? "O evento foi cancelado: as parcelas em aberto serão excluídas e o valor já pago vira a linha \"Devolução ao cliente\"."
                    : "O cliente já pagou todo o valor do evento: as parcelas em aberto serão excluídas"}
                  {!eventoCancelado && valorADevolver > 0 && " e o valor pago a mais vira a linha \"Devolução ao cliente\""}
                  {!eventoCancelado && "."}
                </p>
              </div>
            )}
          </section>
        )}


        {mostrarAcompanhamento && (
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">Pagamentos</h2>
              <div className="flex flex-wrap items-center gap-2">
                {podeInserirCartao && (
                  <CartaoCreditoModal
                    eventoId={evento.id}
                    token={token}
                    label={evento.cartao ? `Alterar dados do cartão (final ${evento.cartao.final})` : "Inserir dados do cartão"}
                    className="h-9 px-3 text-sm bg-amber-600 text-white hover:bg-amber-700 cursor-pointer rounded-lg"
                    onSalvo={(pagamentos, cartao) => {
                      substituirPagamentos(pagamentos);
                      atualizarCartaoSalvo(cartao);
                      setSucesso("Cartão salvo. Escolha \"Cartão\" em cada parcela para pagar agora ou agendar o pagamento.");
                    }}
                  />
                )}
                {podeRemoverCartao && (
                  <button
                    type="button"
                    onClick={removerCartao}
                    className="h-9 px-3 text-sm text-red-600 border border-red-200 bg-red-50 hover:bg-red-100 cursor-pointer rounded-lg"
                  >
                    Remover cartão de crédito
                  </button>
                )}
                {gerenciaCartaoAdministrador && (
                  <CartaoCreditoModal
                    token={token}
                    rota="/pagamentos/administrador/cartao"
                    aviso="O cartão fica salvo na sua conta para pagar as devoluções aos clientes, na hora ou agendadas; as devoluções já agendadas passam para ele."
                    label={
                      cartaoAdministrador
                        ? `Alterar seu cartão (final ${cartaoAdministrador.final})`
                        : "Inserir seu cartão para devoluções"
                    }
                    className="h-9 px-3 text-sm bg-amber-600 text-white hover:bg-amber-700 cursor-pointer rounded-lg"
                    onSalvo={(resposta) => {
                      setCartaoAdministrador(resposta?.cartao ?? null);
                      recarregarPagamentos();
                      setSucesso("Seu cartão foi salvo. Escolha \"Cartão\" na devolução para pagar agora ou agendar.");
                    }}
                  />
                )}
                {gerenciaCartaoAdministrador && cartaoAdministrador && (
                  <button
                    type="button"
                    onClick={removerCartaoAdministrador}
                    className="h-9 px-3 text-sm text-red-600 border border-red-200 bg-red-50 hover:bg-red-100 cursor-pointer rounded-lg"
                  >
                    Remover seu cartão
                  </button>
                )}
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
            </div>
            <ListaPagamentos
              pagamentos={evento.pagamentos ?? []}
              role={role}
              userId={userId}
              token={token}
              podePagar={clientePodePagar}
              cartaoSalvo={evento.cartao}
              onListaAtualizada={substituirPagamentos}
              onCartaoAtualizado={atualizarCartaoSalvo}
              cartaoAdministrador={cartaoAdministrador}
              onCartaoAdministradorAtualizado={setCartaoAdministrador}
              eventoStatus={evento.status}
              ajustesPendentes={ajustesPendentes}
              numeroAditivoPendente={aditivoPendente?.numero ?? null}
              // Mudança de valor de parcela gera (ou atualiza) o aditivo: o documento é gerado de novo.
              onAlteracaoAditivo={() => atualizarAditivo()}
              // Qualquer outra edição de parcela muda o valor total do evento: recarrega a tela e avisa.
              onRecarregarEvento={() => carregarEvento()}
              onMensagem={(texto) => {
                setErro("");
                setSucesso(texto);
              }}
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
      <ConfirmarModal
        aberto={confirmandoCancelarAditivo}
        titulo={`Cancelar o aditivo nº ${aditivoPendente?.numero ?? ""}?`}
        mensagem="Os ajustes de valor e as prorrogações que ele já aplicou voltam ao que eram (o valor total do evento também) e os serviços incluídos por ele saem do evento."
        onSim={confirmarCancelamentoDoAditivo}
        onNao={() => setConfirmandoCancelarAditivo(false)}
      />
    </div>
  );
}
