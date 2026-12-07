import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "#lib/api.js";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
import { EVENTO_ACEITA_ADITIVO_NA_PARCELA, STATUS_PAGAMENTO_LABELS, ehDevolucao, nomeMetodoPagamento } from "#lib/eventoFase.js";
import { correspondeBusca } from "#lib/busca.js";
import { CampoBusca } from "./CampoBusca";
import { StatusPagamentoBadge } from "./StatusBadge";
import { ComprovanteUpload } from "./ComprovanteUpload";
import { DetalhePagamentoModal } from "./DetalhePagamentoModal";
import { SolicitarProrrogacaoModal } from "./SolicitarProrrogacaoModal";
import { EditarPagamentoModal } from "./EditarPagamentoModal";
import { CartaoCreditoModal } from "./CartaoCreditoModal";
import { RecusarComMotivoModal } from "./RecusarComMotivoModal";
import { ConfirmarModal } from "./ConfirmarModal";

const COMPROVANTES_BUCKET = "Contrato";
const ALTURA_PAGAMENTOS_PX = 520;

function parcelaTexto(p) {
  return p.numeroParcela ? `${p.numeroParcela}${p.totalParcelas ? `/${p.totalParcelas}` : ""}` : "—";
}

function metodoTexto(p) {
  return p.cartao ? `Cartão final ${p.cartao.final}` : nomeMetodoPagamento(p.metodo) || "—";
}

function valoresBuscaveis(p) {
  return [
    p.descricao,
    parcelaTexto(p),
    Number(p.valor).toFixed(2),
    p.vencimento,
    metodoTexto(p),
    STATUS_PAGAMENTO_LABELS[p.status] ?? p.status,
    p.prorrogacaoSolicitada && "Prorrogação pedida",
  ];
}

export function ListaPagamentos({
  pagamentos,
  role,
  userId,
  token,
  podePagar,
  cartaoSalvo,
  onAtualizado,
  onListaAtualizada,
  onCartaoAtualizado,
  cartaoAdministrador = null,
  onCartaoAdministradorAtualizado,
  // Depois da contratação, mudar o valor da parcela gera um aditivo: `ajustesPendentes` traz, por parcela, a diferença
  // que já vale e está no aditivo pendente, esperando a assinatura ({ pagamentoId, diferenca }).
  eventoStatus,
  ajustesPendentes = [],
  numeroAditivoPendente = null,
  onAlteracaoAditivo,
  // Depois de editar uma parcela, a tela recarrega o evento (o valor total muda junto) e mostra uma mensagem.
  onRecarregarEvento,
  onMensagem,
}) {
  const visiveis = useMemo(() => {
    if (role === "ADMINISTRADOR" || role === "CLIENTE") return pagamentos;
    return pagamentos.filter((p) => p.registradoPorId === userId);
  }, [pagamentos, role, userId]);

  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");
  // A devolução ao cliente é paga pelo administrador, com o mesmo fluxo que o cliente usa nas parcelas dele.
  const podePagarLinha = (p) => (ehDevolucao(p) ? role === "ADMINISTRADOR" : podePagar);
  // Parcela do cliente no cartão: quem insere os dados do cartão é o cliente. O administrador só vê o botão
  // quando ele mesmo vai pagar (devolução ao cliente) ou quando já há algo a ver (pagamento automático, pago, comprovante).
  const escondeInserirDadosDoCartao = (p) =>
    role === "ADMINISTRADOR" &&
    !ehDevolucao(p) &&
    p.metodo === "Cartão" &&
    !["PAGO", "PAGAMENTO_AUTOMATICO", "AGUARDANDO_CONFIRMACAO"].includes(p.status);
  // Na devolução, o administrador paga com o cartão salvo na conta dele, nunca com o do cliente.
  const propsDaDevolucao = (p) =>
    ehDevolucao(p)
      ? { devolucao: true, cartaoSalvo: cartaoAdministrador, onCartaoAtualizado: onCartaoAdministradorAtualizado }
      : {};
  const filtrados = useMemo(
    () => visiveis.filter((p) => correspondeBusca(busca, valoresBuscaveis(p))),
    [visiveis, busca]
  );

  const conteudoTabelaRef = useRef(null);
  const [tabelaExpandida, setTabelaExpandida] = useState(false);
  const [tabelaExcede, setTabelaExcede] = useState(false);
  useEffect(() => {
    const el = conteudoTabelaRef.current;
    if (!el) return;
    const medir = () => setTabelaExcede(el.offsetHeight > ALTURA_PAGAMENTOS_PX);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [filtrados.length]);

  const viaAditivo = EVENTO_ACEITA_ADITIVO_NA_PARCELA.includes(eventoStatus);
  const ajusteDa = (p) => ajustesPendentes.find((a) => a.pagamentoId === p.id)?.diferenca ?? 0;
  // Parcelas em que o cliente ainda pode pedir mais prazo (inclusive as agendadas no cartão).
  const emAberto = (p) => ["PENDENTE", "ATRASADO", "PAGAMENTO_AUTOMATICO"].includes(p.status);
  // Comprovante vale para Pix e boleto; o cliente envia e o administrador aprova (no cartão a cobrança é automática).
  const aceitaComprovante = (p) =>
    ["PENDENTE", "ATRASADO", "AGUARDANDO_CONFIRMACAO"].includes(p.status) && ["Pix", "Boleto"].includes(p.metodo);

  // O comprovante do cliente deixa a parcela "aguardando confirmação"; só a aprovação do administrador a marca como paga.
  const enviarComprovante = async (pagamento, file) => {
    const url = await uploadArquivoPublico({
      token,
      bucket: COMPROVANTES_BUCKET,
      pasta: `comprovantes-pagamento/${pagamento.eventoId}`,
      arquivo: file,
    });
    const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/comprovante`, {
      token,
      method: "PUT",
      body: { comprovanteUrl: url },
    });
    onAtualizado?.(atualizado);
  };

  const [respondendoId, setRespondendoId] = useState(null);
  // Janela de confirmação com "Sim" e "Não": `aoConfirmar` roda quando a pessoa clica em "Sim".
  const [confirmacao, setConfirmacao] = useState(null);
  const pedirConfirmacao = (mensagem, aoConfirmar) => setConfirmacao({ mensagem, aoConfirmar });
  const responderConfirmacao = (sim) => {
    const atual = confirmacao;
    setConfirmacao(null);
    if (sim) atual?.aoConfirmar();
  };

  const aprovarComprovante = (pagamento) =>
    pedirConfirmacao(
      `Confirmar que os R$ ${Number(pagamento.valor).toFixed(2)} desta parcela foram recebidos? Ela passará a constar como paga.`,
      () => executarAprovacao(pagamento)
    );
  const executarAprovacao = async (pagamento) => {
    setErro("");
    setRespondendoId(pagamento.id);
    try {
      const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/comprovante/aprovar`, { token, method: "POST" });
      onAtualizado?.(atualizado);
    } catch (err) {
      setErro(err.message || "Erro ao aprovar o comprovante.");
    } finally {
      setRespondendoId(null);
    }
  };

  // O cliente desiste do pedido de prorrogação enquanto a organização ainda não decidiu.
  const cancelarProrrogacao = (pagamento) =>
    pedirConfirmacao("Cancelar o pedido de prorrogação desta parcela?", () => executarCancelamentoDaProrrogacao(pagamento));
  const executarCancelamentoDaProrrogacao = async (pagamento) => {
    setErro("");
    setRespondendoId(pagamento.id);
    try {
      const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/prorrogacao`, { token, method: "DELETE" });
      onAtualizado?.(atualizado);
    } catch (err) {
      setErro(err.message || "Erro ao cancelar o pedido de prorrogação.");
    } finally {
      setRespondendoId(null);
    }
  };

  // O cliente desiste do comprovante enquanto a organização ainda não decidiu: a parcela volta a pendente.
  const cancelarComprovante = (pagamento) =>
    pedirConfirmacao(
      "Cancelar o envio do comprovante? A parcela volta a ficar pendente e você pode enviar outro depois.",
      () => executarCancelamentoDoComprovante(pagamento)
    );
  const executarCancelamentoDoComprovante = async (pagamento) => {
    setErro("");
    setRespondendoId(pagamento.id);
    try {
      const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/comprovante`, { token, method: "DELETE" });
      onAtualizado?.(atualizado);
    } catch (err) {
      setErro(err.message || "Erro ao cancelar o envio do comprovante.");
    } finally {
      setRespondendoId(null);
    }
  };

  const recusarComprovante = async (pagamento, motivo) => {
    const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/comprovante/recusar`, {
      token,
      method: "POST",
      body: { motivo },
    });
    onAtualizado?.(atualizado);
  };

  const [pagandoId, setPagandoId] = useState(null);
  const pagarAgora = async (pagamento) => {
    const acao = ehDevolucao(pagamento) ? "Devolver ao cliente" : "Pagar";
    if (!window.confirm(`${acao} agora R$ ${Number(pagamento.valor).toFixed(2)} no cartão final ${pagamento.cartao?.final ?? ""}?`)) {
      return;
    }
    setErro("");
    setPagandoId(pagamento.id);
    try {
      const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/cartao-salvo`, {
        token,
        method: "PUT",
        body: { pagarAgora: true },
      });
      onAtualizado?.(atualizado);
    } catch (err) {
      setErro(err.message || "Erro ao pagar a parcela.");
    } finally {
      setPagandoId(null);
    }
  };

  const excluirPagamento = async (pagamento) => {
    const identificacao = [pagamento.descricao, pagamento.numeroParcela && `parcela ${parcelaTexto(pagamento)}`]
      .filter(Boolean)
      .join(" — ");
    const aviso = pagamento.status === "PAGO" ? " Ele já consta como pago." : "";
    if (!window.confirm(`Excluir o pagamento${identificacao ? ` "${identificacao}"` : ""}?${aviso} Essa ação não pode ser desfeita.`)) {
      return;
    }
    setErro("");
    try {
      await apiFetch(`/pagamentos/${pagamento.id}`, { token, method: "DELETE" });
      onListaAtualizada?.(pagamentos.filter((p) => p.id !== pagamento.id));
    } catch (err) {
      setErro(err.message || "Erro ao excluir o pagamento.");
    }
  };

  if (visiveis.length === 0) {
    return <p className="text-sm text-gray-500">Nenhum pagamento solicitado até o momento.</p>;
  }

  return (
    <div className="space-y-3">
      {erro && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">{erro}</div>
      )}
      <CampoBusca
        valor={busca}
        onChange={setBusca}
        placeholder="Buscar por descrição, parcela, valor, vencimento, método ou status..."
      />
      {filtrados.length === 0 ? (
        <p className="text-sm text-gray-500">Nenhum pagamento encontrado para "{busca.trim()}".</p>
      ) : (
        <div>
          <div
            className="relative overflow-hidden"
            style={tabelaExpandida ? undefined : { maxHeight: ALTURA_PAGAMENTOS_PX }}
          >
            <div ref={conteudoTabelaRef} className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="divide-x divide-gray-200 bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3">Descrição do pagamento</th>
                    <th className="px-4 py-3">Parcela</th>
                    <th className="px-4 py-3">Valor</th>
                    <th className="px-4 py-3">Vencimento</th>
                    <th className="px-4 py-3">Método</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {filtrados.map((p) => (
                    <tr key={p.id} className={`divide-x divide-gray-200 ${ehDevolucao(p) ? "bg-red-50/40" : ""}`}>
                      <td className="min-w-48 align-middle px-4 py-3 text-slate-700">
                        {p.descricao || "—"}
                        {ehDevolucao(p) && (
                          <p className="text-xs text-red-600">Valor a ser pago pela organização ao cliente</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap align-middle px-4 py-3">{parcelaTexto(p)}</td>
                      <td className="whitespace-nowrap align-middle px-4 py-3 font-medium">
                        R$ {Number(p.valor).toFixed(2)}
                        {ajusteDa(p) !== 0 && (
                          <p className="text-xs font-normal text-amber-700">
                            Inclui ajuste de {ajusteDa(p) > 0 ? "+" : "−"} R$ {Math.abs(ajusteDa(p)).toFixed(2)} (aditivo nº{" "}
                            {numeroAditivoPendente})
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap align-middle px-4 py-3 text-slate-500">
                        {p.vencimento || "—"}
                        {!p.prorrogacaoSolicitada && p.motivoProrrogacao?.startsWith("Recusada:") && (
                          <p className="max-w-48 whitespace-normal text-xs text-red-600">
                            Prorrogação recusada{p.motivoProrrogacao.slice("Recusada".length)}
                          </p>
                        )}
                        {p.prorrogacaoSolicitada && emAberto(p) && (
                          <span
                            title={p.motivoProrrogacao || "Prorrogação solicitada"}
                            className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-amber-700"
                          >
                            Prorrogação pedida
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap align-middle px-4 py-3 text-slate-500">
                        {metodoTexto(p)}
                      </td>
                      <td className="whitespace-nowrap align-middle px-4 py-3">
                        {p.status === "AGUARDANDO_CONFIRMACAO" ? (
                          // w-min: o texto quebra na largura da badge, então fica alinhado com ela.
                          <div className="inline-flex w-min flex-col gap-1">
                            <StatusPagamentoBadge status={p.status} />
                            <p className="whitespace-normal text-xs leading-snug text-yellow-700">
                              {role === "ADMINISTRADOR"
                                ? "Confira o comprovante e aprove ou recuse."
                                : "Comprovante enviado. A organização vai confirmar."}
                            </p>
                          </div>
                        ) : (
                          <StatusPagamentoBadge status={p.status} />
                        )}
                      </td>
                      <td className="whitespace-nowrap align-middle px-4 py-3 text-right">
                        <div className="flex flex-col items-stretch justify-center gap-1">
                          {!escondeInserirDadosDoCartao(p) && (
                            <DetalhePagamentoModal
                              pagamento={p}
                              token={token}
                              podeEscolherMetodo={podePagarLinha(p)}
                              onAtualizado={onAtualizado}
                              cartaoSalvo={cartaoSalvo}
                              onCartaoAtualizado={onCartaoAtualizado}
                              {...propsDaDevolucao(p)}
                            />
                          )}
                          {role === "ADMINISTRADOR" && (
                            <>
                              {p.status === "AGUARDANDO_CONFIRMACAO" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => aprovarComprovante(p)}
                                    disabled={respondendoId === p.id}
                                    className="block w-full text-center text-white bg-emerald-600 py-0.5 px-2.5 rounded-lg leading-6 border border-emerald-600 text-sm cursor-pointer whitespace-nowrap hover:bg-emerald-700 transition-colors disabled:opacity-60 disabled:cursor-wait"
                                  >
                                    {respondendoId === p.id ? "Aprovando..." : "Aprovar comprovante"}
                                  </button>
                                  <RecusarComMotivoModal
                                    rotulo="Recusar comprovante"
                                    titulo="Recusar comprovante"
                                    descricao="A parcela volta para pendente. O cliente vê o motivo na lista de documentos e pode enviar outro comprovante."
                                    placeholder="Ex.: o valor do comprovante não confere com a parcela."
                                    onConfirmar={(motivo) => recusarComprovante(p, motivo)}
                                  />
                                </>
                              )}
                              {p.status !== "AGUARDANDO_CONFIRMACAO" && (
                                <EditarPagamentoModal
                                  pagamento={p}
                                  token={token}
                                  onAtualizado={onAtualizado}
                                  viaAditivo={viaAditivo && !ehDevolucao(p)}
                                  alteraTotal={!ehDevolucao(p)}
                                  numeroAditivo={numeroAditivoPendente}
                                  onAlteracaoAditivo={onAlteracaoAditivo}
                                  onRecarregarEvento={onRecarregarEvento}
                                  onMensagem={onMensagem}
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => excluirPagamento(p)}
                                className="block w-full text-center text-red-600 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-gray-300 text-sm cursor-pointer whitespace-nowrap hover:bg-gray-100 transition-colors"
                              >
                                Excluir
                              </button>
                            </>
                          )}
                          {podePagarLinha(p) && p.status === "PAGAMENTO_AUTOMATICO" && (
                            <>
                              <button
                                type="button"
                                onClick={() => pagarAgora(p)}
                                disabled={pagandoId === p.id}
                                className="block w-full text-center text-white bg-amber-600 py-0.5 px-2.5 rounded-lg leading-6 border border-amber-600 text-sm cursor-pointer whitespace-nowrap hover:bg-amber-700 transition-colors disabled:opacity-60 disabled:cursor-wait"
                              >
                                {pagandoId === p.id ? "Pagando..." : ehDevolucao(p) ? "Devolver agora" : "Pagar agora"}
                              </button>
                              {!ehDevolucao(p) && (
                                <CartaoCreditoModal
                                  eventoId={p.eventoId}
                                  token={token}
                                  label="Alterar dados do cartão"
                                  className="block w-full text-center text-blue-700 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-blue-300 text-sm cursor-pointer whitespace-nowrap hover:bg-blue-50 transition-colors"
                                  onSalvo={(lista, cartao) => {
                                    onListaAtualizada?.(lista);
                                    onCartaoAtualizado?.(cartao);
                                  }}
                                />
                              )}
                              
                            </>
                          )}
                          {role === "CLIENTE" && podePagarLinha(p) && viaAditivo && emAberto(p) && !p.prorrogacaoSolicitada && (
                            <SolicitarProrrogacaoModal pagamento={p} token={token} onAtualizado={onAtualizado} />
                          )}
                          {role === "CLIENTE" && podePagarLinha(p) && emAberto(p) && p.prorrogacaoSolicitada && (
                            <button
                              type="button"
                              onClick={() => cancelarProrrogacao(p)}
                              disabled={respondendoId === p.id}
                              className="block w-full text-center text-amber-700 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-amber-300 text-sm cursor-pointer whitespace-nowrap hover:bg-amber-50 transition-colors disabled:opacity-60 disabled:cursor-wait"
                            >
                              {respondendoId === p.id ? "Cancelando..." : "Cancelar pedido de prorrogação"}
                            </button>
                          )}
                          {p.comprovanteUrl && (
                            <a
                              href={p.comprovanteUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="block w-full text-center text-amber-700 bg-amber-200 py-0.5 px-2.5 rounded-lg leading-6 border text-base cursor-pointer whitespace-nowrap"
                            >
                              Ver comprovante
                            </a>
                          )}
                          {podePagarLinha(p) && aceitaComprovante(p) && (
                            <ComprovanteUpload
                              label={p.status === "AGUARDANDO_CONFIRMACAO" ? "Substituir comprovante" : "Enviar comprovante"}
                              textSets = "text-sm text-gray-700 "
                              className="bg-white border border-gray-600 py-0.5 px-1 rounded-lg transition-colors hover:bg-gray-100"
                              onUpload={(file) => enviarComprovante(p, file)}
                            />
                          )}
                          {role === "CLIENTE" && podePagarLinha(p) && p.status === "AGUARDANDO_CONFIRMACAO" && (
                            <button
                              type="button"
                              onClick={() => cancelarComprovante(p)}
                              disabled={respondendoId === p.id}
                              className="block w-full text-center text-red-600 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-red-200 text-sm cursor-pointer whitespace-nowrap hover:bg-red-50 transition-colors disabled:opacity-60 disabled:cursor-wait"
                            >
                              {respondendoId === p.id ? "Cancelando..." : "Cancelar envio do comprovante"}
                            </button>
                          )}
                          {podePagarLinha(p) && p.metodo && p.status !== "PAGO" && p.status !== "AGUARDANDO_CONFIRMACAO" && (
                            <DetalhePagamentoModal
                              pagamento={p}
                              token={token}
                              podeEscolherMetodo={podePagarLinha(p)}
                              onAtualizado={onAtualizado}
                              cartaoSalvo={cartaoSalvo}
                              onCartaoAtualizado={onCartaoAtualizado}
                              alterarMetodo
                              {...propsDaDevolucao(p)}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {tabelaExcede && !tabelaExpandida && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white to-transparent" />
            )}
          </div>
          {tabelaExcede && (
            <button className="cursor-pointer shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-3 mx-auto mt-4 block bg-amber-600 text-white hover:bg-amber-700"
              type="button"
              onClick={() => setTabelaExpandida((v) => !v)}
            >
              {tabelaExpandida ? "Mostrar menos" : "Mostrar mais pagamentos"}
            </button>
          )}
        </div>
      )}
      <ConfirmarModal
        aberto={Boolean(confirmacao)}
        mensagem={confirmacao?.mensagem}
        onSim={() => responderConfirmacao(true)}
        onNao={() => responderConfirmacao(false)}
      />
    </div>
  );
}
