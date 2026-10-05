import { useState } from "react";
import { apiFetch } from "#lib/api.js";
import { formatarNumeroCartao, formatarValidade } from "./CartaoCreditoModal";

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


// Com `alterarMetodo`, o modal abre direto na escolha do método para trocar o
// método já definido da parcela (tirando-a do débito automático, se for o caso).
export function DetalhePagamentoModal({
  pagamento,
  token,
  podeEscolherMetodo,
  onAtualizado,
  onListaAtualizada,
  alterarMetodo = false,
}) {
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [dadosCartao, setDadosCartao] = useState({
    numero: "",
    nome: "",
    validade: "",
    cvv: "",
  });
  const [cartaoConfirmado, setCartaoConfirmado] = useState(false);
  const [metodoEscolhido, setMetodoEscolhido] = useState(null);
  const [enviandoMetodo, setEnviandoMetodo] = useState(false);
  const [erroMetodo, setErroMetodo] = useState("");
  const [enviandoCartao, setEnviandoCartao] = useState(false);
  const [erroCartao, setErroCartao] = useState("");

  const metodoBruto = alterarMetodo ? null : pagamento.metodo || metodoEscolhido;
  const metodo = normalizar(metodoBruto);
  const debitoAutomatico = !alterarMetodo && pagamento.status === "DEBITO_AUTOMATICO";
  const escolhendoMetodo = alterarMetodo || (!metodoBruto && podeEscolherMetodo);
  const codigo = gerarCodigoPagamento(pagamento);
  const linhaDigitavel = codigo.replace(/(.{5})(?=.)/g, "$1 ");

  const escolherMetodo = async (m) => {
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

  // Salva o cartão no evento: esta parcela e as demais sem método escolhido
  // passam para o cartão, e as pendentes vão para débito automático.
  const confirmarCartao = async (e) => {
    e.preventDefault();
    if (!cartaoValido) return;
    setErroCartao("");
    setEnviandoCartao(true);
    try {
      const pagamentos = await apiFetch(`/pagamentos/evento/${pagamento.eventoId}/cartao`, {
        token,
        method: "PUT",
        body: { ...dadosCartao, numero: dadosCartao.numero.replace(/\D/g, "") },
      });
      setCartaoConfirmado(true);
      onListaAtualizada?.(pagamentos);
    } catch (err) {
      setErroCartao(err.message || "Erro ao salvar os dados do cartão.");
    } finally {
      setEnviandoCartao(false);
    }
  };

  const fecharModal = () => {
    if (enviandoCartao) return;
    setAberto(false);
    setCartaoConfirmado(false);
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
        ) : debitoAutomatico ? (
          "Ver débito automático"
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
          onClick={fecharModal}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4 text-left whitespace-normal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">
                {alterarMetodo ? "Alterar método de pagamento" : metodoBruto || "Pagamento"}
              </h3>
              <button
                type="button"
                onClick={fecharModal}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            <div className="text-sm text-slate-600 space-y-1">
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
                  {pagamento.status === "DEBITO_AUTOMATICO" ? "Débito automático no cartão" : pagamento.metodo}
                </p>
              )}
            </div>

            {escolhendoMetodo && (
              <div className="space-y-2">
                <p className="text-sm text-slate-600">
                  Escolha como você prefere pagar esta parcela:
                </p>
                {alterarMetodo && pagamento.status === "DEBITO_AUTOMATICO" && (
                  <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded p-2">
                    Esta parcela sairá do débito automático. As demais continuam no cartão.
                  </p>
                )}
                {erroMetodo && (
                  <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">
                    {erroMetodo}
                  </div>
                )}
                <div className="flex flex-col gap-2">
                  {METODOS_DISPONIVEIS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={enviandoMetodo || (alterarMetodo && m === pagamento.metodo && pagamento.status !== "DEBITO_AUTOMATICO")}
                      onClick={() => escolherMetodo(m)}
                      className="w-full text-sm font-medium border border-slate-300 rounded-lg py-3 hover:bg-amber-50 hover:border-amber-400 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {m}
                      {alterarMetodo && m === pagamento.metodo && pagamento.status !== "DEBITO_AUTOMATICO" && " (atual)"}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!escolhendoMetodo && !metodoBruto && (
              <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded p-3">
                O cliente ainda não escolheu a forma de pagamento desta parcela.
              </div>
            )}

            {metodo === "boleto" && (
              <div className="space-y-2">
                <CodigoDeBarras codigo={codigo} />
                <p className="text-xs font-mono text-slate-700 break-all bg-slate-50 border border-slate-200 rounded p-2">
                  {linhaDigitavel}
                </p>
                <button
                  type="button"
                  onClick={copiarCodigo}
                  className="text-xs text-amber-700 underline"
                >
                  {copiado ? "Copiado!" : "Copiar linha digitável"}
                </button>
              </div>
            )}

            {metodo === "pix" && (
              <div className="space-y-2">
                <QrCodePix codigo={codigo} />
                <p className="text-xs font-mono text-slate-700 break-all bg-slate-50 border border-slate-200 rounded p-2">
                  {codigo}
                </p>
                <button
                  type="button"
                  onClick={copiarCodigo}
                  className="text-xs text-amber-700 underline"
                >
                  {copiado ? "Copiado!" : "Copiar código Pix (copia e cola)"}
                </button>
              </div>
            )}

            {debitoAutomatico && (
              <div className="text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded p-3 space-y-1">
                <p className="font-medium">Débito automático no cartão de crédito</p>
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

            {metodo === "cartao" && !debitoAutomatico && (
              <div className="space-y-3">
                {cartaoConfirmado || pagamento.cartao ? (
                  <div className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded p-3 space-y-1">
                    <p>
                      Dados do cartão salvos com sucesso! O pagamento será
                      processado (simulação — nenhuma cobrança real é feita).
                    </p>
                    {pagamento.cartao && <p>Cartão final {pagamento.cartao.final}</p>}
                  </div>
                ) : (
                  <form onSubmit={confirmarCartao} className="space-y-3">
                    <p className="text-xs text-slate-500">
                      Ambiente de simulação: nenhum dado é enviado a uma
                      operadora real.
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
                    {erroCartao && (
                      <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">
                        {erroCartao}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={!cartaoValido || enviandoCartao}
                      className="w-full bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-amber-700 text-white text-sm font-semibold rounded py-2 transition-colors"
                    >
                      {enviandoCartao ? "Salvando..." : "Confirmar pagamento"}
                    </button>
                  </form>
                )}
              </div>
            )}

            

            {metodoBruto && !["boleto", "pix", "cartao"].includes(metodo) && (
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
