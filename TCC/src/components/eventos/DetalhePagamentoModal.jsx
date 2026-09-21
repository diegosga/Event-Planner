import { useState } from "react";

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
export function DetalhePagamentoModal({ pagamento }) {
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const metodo = normalizar(pagamento.metodo);
  const codigo = gerarCodigoPagamento(pagamento);
  const linhaDigitavel = codigo.replace(/(.{5})(?=.)/g, "$1 ");

  const copiarCodigo = async () => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Ambiente sem suporte a clipboard: ignora silenciosamente.
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="text-amber-700 underline text-xs"
      >
        Ver forma de pagamento
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setAberto(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">
                {pagamento.metodo || "Pagamento"}
              </h3>
              <button
                type="button"
                onClick={() => setAberto(false)}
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
              <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded p-3">
                Pagamento via cartão de crédito/débito, combinado diretamente
                com a organização do evento.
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

            {!["boleto", "pix", "cartao", "transferencia"].includes(metodo) && (
              <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded p-3">
                Método: {pagamento.metodo || "Não especificado"}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
