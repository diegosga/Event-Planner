import { useState } from "react";
import { apiFetch } from "#lib/api.js";
import { formatarNumeroCartao, formatarValidade } from "#lib/mascaras.js";
import { nomeMetodoPagamento } from "#lib/eventoFase.js";

export const METODOS_DISPONIVEIS =["Pix", "Boleto", "Cartão"];


function gerarCodigoPagamento(pagamento) {
  const base = `${pagamento.id ?? ""}${pagamento.eventoId ?? ""}${Math.round(
    (Number(pagamento.valor) || 0) * 100
  )}${pagamento.vencimento ?? ""}`;
  let codigo = "";
  for (let i = 0; i < base.length; i++) {
    codigo += base.charCodeAt(i);
  }
  if (!codigo) codigo = "0";
  while (codigo.length < 47) codigo += codigo;
  return codigo.slice(0, 47);
}

function normalizar(str) {
  return (str || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

function CodigoDeBarras({ codigo }) {
  return (
    <div className="flex items-end h-16 gap-[1px] bg-white p-2 border border-slate-200 rounded overflow-hidden">
      {codigo.split("").map((digito, i) => (
        <div
          key={i}
          className="h-full bg-slate-900"
          style={{ width: `${(Number(digito) % 3) + 1}px` }}
        />
      ))}
    </div>
  );
}

function QrCodePix({ codigo }) {
  const tamanho = 14;
  const celulas = Array.from({ length: tamanho * tamanho }, (_, i) => {
    const digito = codigo.charCodeAt(i % codigo.length);
    return (digito + i) % 2 === 0;
  });
  return (
    <div
      className="grid gap-[1px] bg-white p-2 border border-slate-200 rounded w-40 h-40 mx-auto"
      style={{ gridTemplateColumns: `repeat(${tamanho}, 1fr)` }}
    >
      {celulas.map((ativa, i) => (
        <div key={i} className={ativa ? "bg-slate-900" : "bg-white"} />
      ))}
    </div>
  );
}

export function EscolhaQuandoPagar({ pagarAgora, onChange, vencimento, disabled }) {
  const opcoes = [
    { valor: true, titulo: "Pagar agora", descricao: "A parcela já fica paga" },
    {
      valor: false,
      titulo: "Agendar pagamento",
      descricao: vencimento ? `Pagamento automático em ${vencimento}` : "Pagamento automático no vencimento",
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {opcoes.map((o) => (
        <button
          key={o.titulo}
          type="button"
          disabled={disabled}
          onClick={() => onChange(o.valor)}
          className={`rounded-lg border p-2 text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
            pagarAgora === o.valor
              ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500"
              : "border-slate-300 hover:bg-slate-50"
          }`}
        >
          <span className="block text-sm font-medium text-slate-800">{o.titulo}</span>
          <span className="block text-[11px] text-slate-500">{o.descricao}</span>
        </button>
      ))}
    </div>
  );
}

export function DetalhePagamentoModal({
  pagamento,
  token,
  podeEscolherMetodo,
  onAtualizado,
  cartaoSalvo,
  onCartaoAtualizado,
  alterarMetodo = false,
  // Devolução ao cliente: paga pelo administrador com o cartão salvo na conta dele, sem mexer no cartão do cliente.
  devolucao = false,
}) {
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [dadosCartao, setDadosCartao] = useState({
    numero: "",
    nome: "",
    validade: "",
    cvv: "",
  });
  const [etapaCartao, setEtapaCartao] = useState(false);
  const [usarOutroCartao, setUsarOutroCartao] = useState(false);
  const [pagarAgora, setPagarAgora] = useState(false);
  const [metodoEscolhido, setMetodoEscolhido] = useState(null);
  const [enviandoMetodo, setEnviandoMetodo] = useState(false);
  const [erroMetodo, setErroMetodo] = useState("");
  const [enviandoCartao, setEnviandoCartao] = useState(false);
  const [erroCartao, setErroCartao] = useState("");

  const metodoBruto = alterarMetodo ? null : pagamento.metodo || metodoEscolhido;
  const metodo = normalizar(metodoBruto);
  const pago = !alterarMetodo && pagamento.status === "PAGO";
  // Comprovante de Pix ou boleto enviado: a parcela só vira paga quando o administrador aprova.
  const aguardandoConfirmacao = !alterarMetodo && pagamento.status === "AGUARDANDO_CONFIRMACAO";
  const pagamentoAutomatico = pagamento.status === "PAGAMENTO_AUTOMATICO";
  const mostrarPagamentoAutomatico = !alterarMetodo && pagamentoAutomatico;
  const escolhendoMetodo =
    !pago && !aguardandoConfirmacao && (alterarMetodo || (!metodoBruto && podeEscolherMetodo)) && !etapaCartao;
  const mostrarEtapaCartao =
    !pago &&
    (etapaCartao || (podeEscolherMetodo && metodo === "cartao" && !mostrarPagamentoAutomatico && !pagamento.cartao));
  // Parcela paga mostra só o recibo, sem códigos de pagamento nem formulários
  const metodoPendente = pago || aguardandoConfirmacao ? "" : metodo;
  const dataPagamento = (pagamento.dataPagamento ?? "").includes("-")
    ? pagamento.dataPagamento.split("-").reverse().join("/")
    : pagamento.dataPagamento;
  const codigo = gerarCodigoPagamento(pagamento);
  const linhaDigitavel = codigo.replace(/(.{5})(?=.)/g, "$1 ");

  const escolherMetodo = async (m) => {
    if (m === "Cartão") {
      setErroCartao("");
      setUsarOutroCartao(false);
      setEtapaCartao(true);
      return;
    }
    setErroMetodo("");
    setEnviandoMetodo(true);
    try {
      if (alterarMetodo) {
        const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/metodo`, {
          token,
          method: "PUT",
          body: { metodo: m },
        });
        onAtualizado?.(atualizado);
        setAberto(false);
        return;
      }
      const atualizado = await apiFetch(`/pagamentos/${pagamento.id}`, {
        token,
        method: "PUT",
        body: {
          eventoId: pagamento.eventoId,
          numeroParcela: pagamento.numeroParcela,
          totalParcelas: pagamento.totalParcelas,
          valor: pagamento.valor,
          vencimento: pagamento.vencimento,
          metodo: m,
          registradoPorId: pagamento.registradoPorId,
          status: pagamento.status,
          comprovanteUrl: pagamento.comprovanteUrl,
          dataPagamento: pagamento.dataPagamento,
        },
      });
      setMetodoEscolhido(m);
      onAtualizado?.(atualizado);
    } catch (err) {
      setErroMetodo(err.message || "Erro ao definir a forma de pagamento.");
    } finally {
      setEnviandoMetodo(false);
    }
  };

  const copiarCodigo = async () => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
    }
  };

  const cartaoValido =
    dadosCartao.numero.replace(/\D/g, "").length === 16 &&
    dadosCartao.nome.trim().length > 2 &&
    dadosCartao.validade.length === 5 &&
    dadosCartao.cvv.length >= 3;

  const colocarNoCartao = async (rota, body) => {
    setErroCartao("");
    setEnviandoCartao(true);
    try {
      const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/${rota}`, { token, method: "PUT", body });
      onAtualizado?.(atualizado);
      return true;
    } catch (err) {
      setErroCartao(err.message || "Erro ao colocar a parcela no cartão.");
      return false;
    } finally {
      setEnviandoCartao(false);
    }
  };

  const usarCartaoSalvo = async () => {
    if (await colocarNoCartao("cartao-salvo", { pagarAgora })) fecharModal(true);
  };

  const pagarAutomaticoAgora = async () => {
    if (!window.confirm(`Pagar agora R$ ${Number(pagamento.valor).toFixed(2)} no cartão?`)) return;
    if (await colocarNoCartao("cartao-salvo", { pagarAgora: true })) fecharModal(true);
  };

  const textoConfirmar = enviandoCartao
    ? "Salvando..."
    : pagarAgora
      ? `${devolucao ? "Devolver" : "Pagar"} R$ ${Number(pagamento.valor).toFixed(2)} agora`
      : "Agendar pagamento";

  const confirmarCartao = async (e) => {
    e.preventDefault();
    if (!cartaoValido) return;
    const numero = dadosCartao.numero.replace(/\D/g, "");
    if (await colocarNoCartao("cartao", { ...dadosCartao, numero, pagarAgora })) {
      onCartaoAtualizado?.({ final: numero.slice(-4), nome: dadosCartao.nome.trim().toUpperCase(), validade: dadosCartao.validade });
      fecharModal(true);
    }
  };

  const fecharModal = (forcar = false) => {
    if (enviandoCartao && !forcar) return;
    setAberto(false);
    setEtapaCartao(false);
    setUsarOutroCartao(false);
    setPagarAgora(false);
    setErroCartao("");
    setDadosCartao({ numero: "", nome: "", validade: "", cvv: "" });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className={
          alterarMetodo
            ? "block w-full text-center text-slate-700 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-gray-300 text-sm cursor-pointer whitespace-nowrap hover:bg-gray-100 transition-colors"
            : "block w-full text-center text-amber-700 bg-amber-100 py-0.5 px-2.5 rounded-lg leading-6 border text-base cursor-pointer whitespace-nowrap"
        }
      >
        {alterarMetodo ? (
          "Alterar método de pagamento"
        ) : pago ? (
          pagamento.comprovanteUrl ? "Ver pagamento" : "Ver comprovante"
        ) : aguardandoConfirmacao ? (
          "Ver pagamento enviado"
        ) : mostrarPagamentoAutomatico ? (
          "Ver pagamento automático"
        ) : (
          <>
            {metodoBruto === "Pix" && "Ver chave pix e qr code"}
            {metodoBruto === "Boleto" && "Ver o boleto bancário"}
            {metodoBruto === "Cartão" && "Inserir informações pra pagamento"}
            {!metodoBruto &&
              (podeEscolherMetodo ? "Escolher forma de pagamento" : "Escolha pendente da forma de pagamento")}
          </>
        )}
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => fecharModal()}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4 text-left whitespace-normal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">
                {alterarMetodo ? "Alterar método de pagamento" : pago ? "Comprovante de pagamento" : nomeMetodoPagamento(metodoBruto) || "Pagamento"}
              </h3>
              <button
                type="button"
                onClick={() => fecharModal()}
                className="cursor-pointer text-slate-400 hover:text-slate-600"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            <div className="text-sm text-slate-600 space-y-1">
              {pagamento.descricao && <p>Descrição: {pagamento.descricao}</p>}
              <p>
                Parcela:{" "}
                {pagamento.numeroParcela
                  ? `${pagamento.numeroParcela}${
                      pagamento.totalParcelas ? `/${pagamento.totalParcelas}` : ""
                    }`
                  : "—"}
              </p>
              <p>
                Valor:{" "}
                <span className="font-semibold text-slate-800">
                  R$ {Number(pagamento.valor).toFixed(2)}
                </span>
              </p>
              <p>Vencimento: {pagamento.vencimento || "—"}</p>
              {alterarMetodo && (
                <p>
                  Método atual:{" "}
                  {pagamentoAutomatico ? "Pagamento automático no cartão" : nomeMetodoPagamento(pagamento.metodo)}
                </p>
              )}
            </div>

            {aguardandoConfirmacao && (
              <div className="text-sm text-yellow-800 bg-yellow-50 border border-yellow-300 rounded p-3 space-y-1">
                <p className="font-medium">Comprovante enviado</p>
                <p>
                  Forma de pagamento: {nomeMetodoPagamento(pagamento.metodo) || "—"}. A parcela consta como paga depois
                  que a organização aprovar o comprovante.
                </p>
                {pagamento.comprovanteUrl && (
                  <a
                    href={pagamento.comprovanteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block pt-1 text-xs text-yellow-700 underline"
                  >
                    Abrir comprovante enviado
                  </a>
                )}
              </div>
            )}

            {pago && (
              <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded p-3 space-y-1">
                <p className="font-medium">Pagamento confirmado</p>
                <p>Pago em: {dataPagamento || "—"}</p>
                <p>
                  Método:{" "}
                  {pagamento.cartao
                    ? `Cartão de crédito final ${pagamento.cartao.final} (${pagamento.cartao.nome})`
                    : nomeMetodoPagamento(pagamento.metodo) || "—"}
                </p>
                {metodo === "cartao" && <p>Autorização: {codigo.slice(0, 12)}</p>}
                {pagamento.comprovanteUrl && (
                  <a
                    href={pagamento.comprovanteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block pt-1 text-xs text-emerald-700 underline"
                  >
                    Abrir comprovante enviado
                  </a>
                )}
                {metodo === "cartao" && (
                  <p className="text-xs text-emerald-700">Simulação — nenhuma cobrança real foi feita.</p>
                )}
              </div>
            )}

            {escolhendoMetodo && (
              <div className="space-y-2">
                <p className="text-sm text-slate-600">
                  {devolucao ? "Escolha como a devolução será feita ao cliente:" : "Escolha como você prefere pagar esta parcela:"}
                </p>
                {alterarMetodo && pagamentoAutomatico && (
                  <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded p-2">
                    Esta parcela sairá do pagamento automático. As demais continuam no cartão.
                  </p>
                )}
                {erroMetodo && (
                  <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">
                    {erroMetodo}
                  </div>
                )}
                <div className="flex flex-col gap-2">
                  {METODOS_DISPONIVEIS.map((m) => {
                    const atual =
                      alterarMetodo &&
                      m === pagamento.metodo &&
                      !pagamentoAutomatico &&
                      !(m === "Cartão" && !pagamento.cartao);
                    return (
                      <button
                        key={m}
                        type="button"
                        disabled={enviandoMetodo || atual}
                        onClick={() => escolherMetodo(m)}
                        className="w-full text-sm font-medium border border-slate-300 rounded-lg py-3 hover:bg-amber-50 hover:border-amber-400 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {nomeMetodoPagamento(m)}
                        {atual && " (atual)"}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!escolhendoMetodo && !metodoBruto && !etapaCartao && !pago && (
              <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded p-3">
                {devolucao
                  ? "A organização ainda não escolheu a forma da devolução."
                  : "O cliente ainda não escolheu a forma de pagamento desta parcela."}
              </div>
            )}

            {metodoPendente === "boleto" && (
              <div className="space-y-2">
                <CodigoDeBarras codigo={codigo} />
                <p className="text-xs font-mono text-slate-700 break-all bg-slate-50 border border-slate-200 rounded p-2">
                  {linhaDigitavel}
                </p>
                <button
                  type="button"
                  onClick={copiarCodigo}
                  className="cursor-pointer text-xs text-amber-700 underline"
                >
                  {copiado ? "Copiado!" : "Copiar linha digitável"}
                </button>
              </div>
            )}

            {metodoPendente === "pix" && (
              <div className="space-y-2">
                <QrCodePix codigo={codigo} />
                <p className="text-xs font-mono text-slate-700 break-all bg-slate-50 border border-slate-200 rounded p-2">
                  {codigo}
                </p>
                <button
                  type="button"
                  onClick={copiarCodigo}
                  className="cursor-pointer text-xs text-amber-700 underline"
                >
                  {copiado ? "Copiado!" : "Copiar código Pix (copia e cola)"}
                </button>
              </div>
            )}

            {mostrarPagamentoAutomatico && (
              <div className="text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded p-3 space-y-1">
                <p className="font-medium">Pagamento automático no cartão</p>
                {pagamento.cartao && (
                  <>
                    <p>Cartão final {pagamento.cartao.final}</p>
                    <p>Titular: {pagamento.cartao.nome}</p>
                    <p>Validade: {pagamento.cartao.validade}</p>
                  </>
                )}
                <p className="text-xs text-blue-700">
                  A parcela será cobrada no vencimento (simulação — nenhuma cobrança real é feita).
                </p>
              </div>
            )}

            {mostrarPagamentoAutomatico && podeEscolherMetodo && (
              <div className="space-y-2">
                {erroCartao && (
                  <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">
                    {erroCartao}
                  </div>
                )}
                <button
                  type="button"
                  onClick={pagarAutomaticoAgora}
                  disabled={enviandoCartao}
                  className="cursor-pointer w-full bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-amber-700 text-white text-sm font-semibold rounded py-2 transition-colors"
                >
                  {enviandoCartao ? "Pagando..." : `Pagar R$ ${Number(pagamento.valor).toFixed(2)} agora`}
                </button>
              </div>
            )}

            {metodoPendente === "cartao" && !mostrarPagamentoAutomatico && pagamento.cartao && !etapaCartao && (
              <div className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded p-3 space-y-1">
                <p>
                  Dados do cartão salvos com sucesso! O pagamento será
                  processado (simulação — nenhuma cobrança real é feita).
                </p>
                <p>Cartão final {pagamento.cartao.final}</p>
              </div>
            )}

            {mostrarEtapaCartao && (
              <div className="space-y-3">
                {etapaCartao && (
                  <button
                    type="button"
                    onClick={() => setEtapaCartao(false)}
                    disabled={enviandoCartao}
                    className="cursor-pointer text-xs text-slate-500 hover:text-slate-700"
                  >
                    ← Escolher outro método
                  </button>
                )}
                {cartaoSalvo && !usarOutroCartao ? (
                  <div className="space-y-3">
                    <div className="text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded p-3 space-y-1">
                      <p className="font-medium">{devolucao ? "Seu cartão salvo" : "Cartão salvo"}</p>
                      <p>Cartão final {cartaoSalvo.final}</p>
                      <p>Titular: {cartaoSalvo.nome}</p>
                      <p>Validade: {cartaoSalvo.validade}</p>
                    </div>
                    <EscolhaQuandoPagar
                      pagarAgora={pagarAgora}
                      onChange={setPagarAgora}
                      vencimento={pagamento.vencimento}
                      disabled={enviandoCartao}
                    />
                    <p className="text-xs text-slate-500">
                      Simulação — nenhuma cobrança real é feita.
                    </p>
                    {erroCartao && (
                      <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">
                        {erroCartao}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={usarCartaoSalvo}
                      disabled={enviandoCartao}
                      className="cursor-pointer w-full bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-amber-700 text-white text-sm font-semibold rounded py-2 transition-colors"
                    >
                      {textoConfirmar}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setErroCartao("");
                        setUsarOutroCartao(true);
                      }}
                      disabled={enviandoCartao}
                      className="cursor-pointer block w-full text-center text-xs text-amber-700 underline"
                    >
                      Usar outro cartão
                    </button>
                  </div>
                ) : (
                  <form onSubmit={confirmarCartao} className="space-y-3">
                    <p className="text-xs text-slate-500">
                      {devolucao
                        ? "Informe o seu cartão, que vai pagar a devolução ao cliente. Ele fica salvo na sua conta para as próximas devoluções, e você pode removê-lo quando quiser."
                        : "Os dados ficam salvos de forma criptografada para as próximas parcelas."}{" "}
                      Ambiente de simulação: nenhum dado é enviado a uma operadora real.
                    </p>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Número do cartão
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0000 0000 0000 0000"
                        value={dadosCartao.numero}
                        onChange={(e) =>
                          setDadosCartao((d) => ({
                            ...d,
                            numero: formatarNumeroCartao(e.target.value),
                          }))
                        }
                        className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        maxLength={19}
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Nome impresso no cartão
                      </label>
                      <input
                        type="text"
                        placeholder="Nome como no cartão"
                        value={dadosCartao.nome}
                        onChange={(e) =>
                          setDadosCartao((d) => ({
                            ...d,
                            nome: e.target.value.toUpperCase(),
                          }))
                        }
                        className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        required
                      />
                    </div>
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Validade
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="MM/AA"
                          value={dadosCartao.validade}
                          onChange={(e) =>
                            setDadosCartao((d) => ({
                              ...d,
                              validade: formatarValidade(e.target.value),
                            }))
                          }
                          className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                          maxLength={5}
                          required
                        />
                      </div>
                      <div className="flex-1">
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          CVV
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="000"
                          value={dadosCartao.cvv}
                          onChange={(e) =>
                            setDadosCartao((d) => ({
                              ...d,
                              cvv: e.target.value.replace(/\D/g, "").slice(0, 4),
                            }))
                          }
                          className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                          maxLength={4}
                          required
                        />
                      </div>
                    </div>
                    <EscolhaQuandoPagar
                      pagarAgora={pagarAgora}
                      onChange={setPagarAgora}
                      vencimento={pagamento.vencimento}
                      disabled={enviandoCartao}
                    />
                    {erroCartao && (
                      <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">
                        {erroCartao}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={!cartaoValido || enviandoCartao}
                      className="cursor-pointer w-full bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-amber-700 text-white text-sm font-semibold rounded py-2 transition-colors"
                    >
                      {textoConfirmar}
                    </button>
                    {cartaoSalvo && (
                      <button
                        type="button"
                        onClick={() => {
                          setErroCartao("");
                          setUsarOutroCartao(false);
                        }}
                        disabled={enviandoCartao}
                        className="cursor-pointer block w-full text-center text-xs text-amber-700 underline"
                      >
                        Usar o cartão salvo (final {cartaoSalvo.final})
                      </button>
                    )}
                  </form>
                )}
              </div>
            )}

            

            {metodoBruto && !pago && !["boleto", "pix", "cartao"].includes(metodo) && (
              <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded p-3">
                Método: {metodoBruto}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
