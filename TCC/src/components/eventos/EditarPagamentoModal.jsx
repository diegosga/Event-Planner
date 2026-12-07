import { useState } from "react";
import { apiFetch } from "#lib/api.js";
import { PARCELA_EM_ABERTO } from "#lib/eventoFase.js";

const paraInputData = (data) => ((data ?? "").includes("/") ? data.split("/").reverse().join("-") : data ?? "");
const paraDiaMesAno = (data) => (data.includes("-") ? data.split("-").reverse().join("/") : data);

// Data que o cliente pediu, guardada no texto do pedido ("Nova data pedida: 20/12/2026. Motivo: ...").
const dataPedida = (pagamento) =>
  /Nova data pedida: (\d{2}\/\d{2}\/\d{4})/.exec(pagamento.motivoProrrogacao ?? "")?.[1] ?? null;

const dinheiro = (valor) => `R$ ${Number(valor).toFixed(2)}`;

// Mudar o valor da parcela muda também o valor total do evento. Com o evento contratado (`viaAditivo`), isso gera (ou
// atualiza) um aditivo com o motivo da alteração, para o cliente assinar. O pedido de prorrogação do cliente é decidido
// aqui: mudar o vencimento aprova (e gera o aditivo) e recusar pede o motivo, que o cliente vê.
export function EditarPagamentoModal({
  pagamento,
  token,
  onAtualizado,
  viaAditivo = false,
  alteraTotal = true,
  numeroAditivo = null,
  onAlteracaoAditivo,
  onRecarregarEvento,
  onMensagem,
}) {
  const pedido = Boolean(pagamento.prorrogacaoSolicitada);
  const vencimentoInicial = () => paraInputData(pedido ? dataPedida(pagamento) ?? pagamento.vencimento : pagamento.vencimento);

  const [aberto, setAberto] = useState(false);
  const [descricao, setDescricao] = useState(pagamento.descricao || "");
  const [valor, setValor] = useState(pagamento.valor);
  const [vencimento, setVencimento] = useState(vencimentoInicial());
  const [decisao, setDecisao] = useState("aprovar");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const aguardandoComprovante = pagamento.status === "AGUARDANDO_CONFIRMACAO";
  // Parcela paga ou com comprovante em análise não muda de valor (a devolução ao cliente segue outra regra).
  const valorBloqueado = aguardandoComprovante || (alteraTotal && !PARCELA_EM_ABERTO.includes(pagamento.status));
  const recusando = pedido && decisao === "recusar";
  const mudouValor = !valorBloqueado && Number(valor) !== Number(pagamento.valor);
  // Aprovar a prorrogação também exige o motivo: ele vai escrito no aditivo, junto com o do cliente.
  const motivoObrigatorio = (alteraTotal && mudouValor) || recusando || (pedido && viaAditivo);

  const abrirModal = () => {
    setDescricao(pagamento.descricao || "");
    setValor(pagamento.valor);
    setVencimento(vencimentoInicial());
    setDecisao("aprovar");
    setMotivo("");
    setErro("");
    setAberto(true);
  };

  const fecharModal = () => {
    if (enviando) return;
    setAberto(false);
  };

  const salvar = async (e) => {
    e.preventDefault();
    if (!vencimento || Number(valor) <= 0) {
      setErro("Informe um valor maior que zero e uma data de vencimento.");
      return;
    }
    if (motivoObrigatorio && motivo.trim().length < 3) {
      setErro(
        recusando && !mudouValor
          ? "Informe o motivo da recusa"
          : "Informe o motivo da alteração."
      );
      return;
    }
    setErro("");
    setEnviando(true);
    try {
      const atualizado = await apiFetch(`/pagamentos/${pagamento.id}/editar`, {
        token,
        method: "PUT",
        body: {
          descricao: descricao.trim(),
          // Recusar o pedido mantém o vencimento atual.
          vencimento: recusando ? paraDiaMesAno(pagamento.vencimento) : paraDiaMesAno(vencimento),
          ...(valorBloqueado ? {} : { valor: Number(valor) }),
          ...(motivo.trim() ? { justificativa: motivo.trim() } : {}),
        },
      });
      onAtualizado?.(atualizado);
      setAberto(false);

      // O valor da parcela, o total do evento e o aditivo mudaram no servidor: a tela é atualizada por inteiro.
      const geraAditivo = atualizado?.aditivoNumero != null;
      if (geraAditivo) await onAlteracaoAditivo?.();
      else if (mudouValor || pedido) await onRecarregarEvento?.();

      const partes = [];
      if (mudouValor) {
        partes.push(`Valor da parcela atualizado para ${dinheiro(valor)}.`);
        if (atualizado?.valorTotalEvento != null) partes.push(`Valor total do evento: ${dinheiro(atualizado.valorTotalEvento)}.`);
      }
      if (pedido) partes.push(recusando ? "Prorrogação recusada; o cliente vê o motivo." : "Prorrogação aprovada.");
      if (geraAditivo) partes.push(`Aditivo nº ${atualizado.aditivoNumero} gerado: o cliente precisa assinar e enviar o aditivo.`);
      if (partes.length > 0) onMensagem?.(partes.join(" "));
    } catch (err) {
      setErro(err.message || "Erro ao atualizar o pagamento.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className="block w-full text-center text-slate-700 bg-white py-0.5 px-2.5 rounded-lg leading-6 border border-gray-300 text-sm cursor-pointer whitespace-nowrap hover:bg-gray-100 transition-colors"
      >
        {pedido ? "Responder prorrogação" : "Editar"}
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={fecharModal}
        >
          <form
            onSubmit={salvar}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4 text-left whitespace-normal max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Editar pagamento</h3>
              <button
                type="button"
                onClick={fecharModal}
                className="cursor-pointer text-slate-400 hover:text-slate-600"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            {pedido && (
              <div className="bg-amber-50 text-amber-800 text-sm p-3 rounded border border-amber-200 space-y-2">
                <p className="font-medium">Prorrogação solicitada pelo cliente</p>
                {pagamento.motivoProrrogacao && <p>{pagamento.motivoProrrogacao}</p>}
                <div className="flex gap-4 text-xs">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="decisao"
                      checked={decisao === "aprovar"}
                      onChange={() => setDecisao("aprovar")}
                    />
                    Aprovar (use a data abaixo)
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="decisao"
                      checked={decisao === "recusar"}
                      onChange={() => setDecisao("recusar")}
                    />
                    Recusar
                  </label>
                </div>
                {!recusando && viaAditivo && (
                  <p className="text-xs">Ao aprovar, o vencimento muda e um aditivo é gerado para o cliente assinar.</p>
                )}
              </div>
            )}

            {alteraTotal && !valorBloqueado && (
              <div className="bg-blue-50 text-blue-800 text-xs p-3 rounded border border-blue-200">
                {viaAditivo
                  ? numeroAditivo
                    ? `Mudar o valor muda a parcela e o valor total do evento agora e entra no aditivo nº ${numeroAditivo}, com o motivo, para o cliente assinar.`
                    : "Mudar o valor muda a parcela e o valor total do evento agora e gera um aditivo ao contrato, com o motivo, para o cliente assinar."
                  : "Mudar o valor muda a parcela e também o valor total do evento."}
              </div>
            )}

            {valorBloqueado && (
              <div className="bg-slate-50 text-slate-600 text-xs p-3 rounded border border-slate-200">
                {aguardandoComprovante
                  ? "Aprove ou recuse o comprovante enviado antes de mudar o valor. Descrição e vencimento podem ser editados."
                  : "Esta parcela não está em aberto: o valor não muda. Descrição e vencimento podem ser editados."}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Descrição do pagamento</label>
              <textarea
                rows={2}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Valor (R$)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                disabled={valorBloqueado}
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:bg-slate-100 disabled:text-slate-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Vencimento anterior</label>
              <input
                type="text"
                value={pagamento.vencimento ? paraDiaMesAno(pagamento.vencimento) : "—"}
                disabled
                readOnly
                className="w-full text-sm border border-slate-200 rounded px-3 py-2 bg-slate-100 text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {pedido ? "Vencimento aprovado" : "Novo vencimento"}
              </label>
              <input
                type="date"
                value={recusando ? paraInputData(pagamento.vencimento) : vencimento}
                onChange={(e) => setVencimento(e.target.value)}
                disabled={recusando}
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:bg-slate-100 disabled:text-slate-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Motivo da alteração{" "}
                <span className="font-normal text-slate-500">
                  {motivoObrigatorio ? "(obrigatório)" : "(opcional)"}
                </span>
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder={
                  recusando
                    ? "Ex.: o evento está próximo e a parcela precisa ser paga no prazo."
                    : "Ex.: acréscimo de horas combinado com o cliente."
                }
                className="w-full text-sm border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {erro && (
              <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">
                {erro}
              </div>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="cursor-pointer w-full bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-amber-700 text-white text-sm font-semibold rounded py-2 transition-colors"
            >
              {enviando ? "Salvando..." : "Salvar alterações"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
