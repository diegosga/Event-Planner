import { useState } from "react";
import { apiFetch } from "#lib/api.js";

const METODOS_DISPONIVEIS = ["Pix", "Boleto", "Cartão", "Transferência"];

// Gera um código pseudo-determinístico a partir dos dados do pagamento,
// apenas para exibição visual (não é um código bancário/Pix real, já que
// não há integração com uma instituição financeira neste projeto).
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

// Representação visual (não funcional) de um código de barras de boleto,
// com a largura de cada barra derivada dos dígitos do código gerado.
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

// Representação visual (não funcional) de um QR Code Pix, como um grid de
// células preto/branco derivado do código gerado.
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

// Botão + overlay exibido em cada linha da lista de pagamentos, mostrando
// os dados de cobrança de acordo com o método (boleto, Pix, cartão etc.).
// Formata o número do cartão em grupos de 4 dígitos (mock, sem validação de bandeira).
function formatarNumeroCartao(valor) {
  return valor
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(.{4})(?=.)/g, "$1 ");
}

// Formata a validade como MM/AA.
function formatarValidade(valor) {
  const digitos = valor.replace(/\D/g, "").slice(0, 4);
  if (digitos.length <= 2) return digitos;
  return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
}

// pagamento.metodo só é definido pelo cliente, no momento de pagar: quem
// solicita o pagamento (organizador/administrador/fornecedor/técnico) não
// escolhe a forma de pagamento (ver SolicitarPagamentoModal).
export function DetalhePagamentoModal({ pagamento, token, podeEscolherMetodo, onAtualizado }) {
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

  const metodoBruto = pagamento.metodo || metodoEscolhido;
  const metodo = normalizar(metodoBruto);
  const codigo = gerarCodigoPagamento(pagamento);
  const linhaDigitavel = codigo.replace(/(.{5})(?=.)/g, "$1 ");

  const escolherMetodo = async (m) => {
    setErroMetodo("");
    setEnviandoMetodo(true);
    try {
      // PUT /pagamentos/:id: só o campo metodo muda, o restante é preservado.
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
      // Ambiente sem suporte a clipboard: ignora silenciosamente.
    }
  };

  const cartaoValido =
    dadosCartao.numero.replace(/\D/g, "").length === 16 &&
    dadosCartao.nome.trim().length > 2 &&
    dadosCartao.validade.length === 5 &&
    dadosCartao.cvv.length >= 3;

  const confirmarCartao = (e) => {
    e.preventDefault();
    if (!cartaoValido) return;
    // Mock: não há gateway de pagamento real integrado neste projeto.
    setCartaoConfirmado(true);
  };

  const fecharModal = () => {
    setAberto(false);
    setCartaoConfirmado(false);
    setDadosCartao({ numero: "", nome: "", validade: "", cvv: "" });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="text-amber-700 underline text-xs"
      >
        {metodoBruto === "Pix" && "Ver chave pix e qr code"}
        {metodoBruto === "Boleto" && "Ver o boleto bancário"}
        {metodoBruto === "Cartão" && "Inserir informações pra pagamento"}
        {metodoBruto === "Transferência" && "Ver dados da transferência"}
        {!metodoBruto &&
          (podeEscolherMetodo ? "Escolher forma de pagamento" : "Escolha pendente da forma de pagamento")}
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={fecharModal}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">
                {metodoBruto || "Pagamento"}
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
            </div>

            {!metodoBruto && podeEscolherMetodo && (
              <div className="space-y-2">
                <p className="text-sm text-slate-600">
                  Escolha como você prefere pagar esta parcela:
                </p>
                {erroMetodo && (
                  <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">
                    {erroMetodo}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {METODOS_DISPONIVEIS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={enviandoMetodo}
                      onClick={() => escolherMetodo(m)}
                      className="text-sm font-medium border border-slate-300 rounded-lg py-2 hover:bg-amber-50 hover:border-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!metodoBruto && !podeEscolherMetodo && (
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

            {metodo === "cartao" && (
              <div className="space-y-3">
                {cartaoConfirmado ? (
                  <div className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded p-3">
                    Dados do cartão salvos com sucesso! O pagamento será
                    processado (simulação — nenhuma cobrança real é feita).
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
                    <button
                      type="submit"
                      disabled={!cartaoValido}
                      className="w-full bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-amber-700 text-white text-sm font-semibold rounded py-2 transition-colors"
                    >
                      Confirmar pagamento
                    </button>
                  </form>
                )}
              </div>
            )}

            {metodo === "transferencia" && (
              <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded p-3 space-y-1">
                <p>Transferência bancária para a conta da organização.</p>
                <p className="font-mono text-xs">
                  Identificador da transferência: {codigo.slice(0, 12)}
                </p>
              </div>
            )}

            {metodoBruto && !["boleto", "pix", "cartao", "transferencia"].includes(metodo) && (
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
