import { dadosDoItemDeParcela, ehAjusteDeParcela, ehDevolucao, parcelaDoAjuste } from "#lib/eventoFase.js";
import { ESTILO_DOCUMENTO, escaparHtml, linhaDeOpcoes, precoOuACombinar, textoComQuebraDeLinha, valorMonetario } from "./gerarContrato";

const LINHA_EM_BRANCO = "________________________________________";

// Mesma divisão feita no backend ao confirmar o aditivo: centavos que sobram ficam na última parcela.
function dividirEmParcelas(total, quantidade) {
  const valorParcela = Math.floor((total / quantidade) * 100) / 100;
  const valorUltima = Number((total - valorParcela * (quantidade - 1)).toFixed(2));
  return { valorParcela, valorUltima };
}

function condicoesDePagamento(valorAditivo, quantidade) {
  if (quantidade <= 1) {
    return `uma parcela única de <strong>${valorMonetario(valorAditivo)}</strong>, com vencimento no último dia do mês da confirmação deste aditivo`;
  }
  const { valorParcela, valorUltima } = dividirEmParcelas(valorAditivo, quantidade);
  const valores =
    valorParcela === valorUltima
      ? `de <strong>${valorMonetario(valorParcela)}</strong>`
      : `de <strong>${valorMonetario(valorParcela)}</strong>, sendo a última de <strong>${valorMonetario(valorUltima)}</strong>`;
  return `${quantidade} parcelas mensais ${valores}, totalizando <strong>${valorMonetario(valorAditivo)}</strong>, com vencimento no último dia de cada mês, a partir do mês da confirmação deste aditivo`;
}

// Mesma conta do backend: por pessoa multiplica pelos convidados; os demais, pela quantidade.
export function totalDoItem(item, precoUnitario, convidados) {
  const multiplicador =
    item?.unidade === "por pessoa" ? Number(item.quantidade) * Number(convidados || 0) : Number(item?.quantidade || 0);
  return Number((Number(precoUnitario) * multiplicador).toFixed(2));
}

// Separa o que o aditivo inclui, remove e altera (preço/opções de itens já contratados)
// e calcula o valor dos serviços antes e depois dele.
export function resumirAditivo(itens = [], aditivo, convidados) {
  const aditivoId = aditivo?.id;
  const soma = (valores) => Number(valores.reduce((acc, v) => acc + Number(v || 0), 0).toFixed(2));
  const convidadosNovos = aditivo?.quantidadeConvidadosNova ?? convidados;
  const mudouConvidados = Number(convidadosNovos) !== Number(convidados);
  const removidos = itens.filter((i) => i.removidoNoAditivoId === aditivoId);
  // Cada item que fica, com preço e total depois do aditivo (preço novo e/ou novo número de convidados).
  const depois = itens
    .filter((i) => i.removidoNoAditivoId !== aditivoId)
    .map((item) => {
      const alteracao = (aditivo?.alteracoes ?? []).find((a) => a.itemEventoId === item.id) ?? {};
      const temPrecoNovo = alteracao.precoUnitarioNovo !== null && alteracao.precoUnitarioNovo !== undefined;
      const precoNovo = temPrecoNovo ? alteracao.precoUnitarioNovo : item.precoUnitario;
      const recalcula = temPrecoNovo || (mudouConvidados && item.unidade === "por pessoa");
      const totalNovo = recalcula ? totalDoItem(item, precoNovo, convidadosNovos) : Number(item.total);
      return { item, alteracao, precoNovo, totalNovo };
    });
  // Já contratados que mudam; os incluídos por este aditivo aparecem na tabela de inclusão.
  const alterados = depois.filter(
    (d) => d.item.aditivoId !== aditivoId && (Object.keys(d.alteracao).length > 0 || d.totalNovo !== Number(d.item.total))
  );
  const valorAnterior = soma(itens.filter((i) => i.aditivoId !== aditivoId).map((i) => i.total));
  const valorNovo = soma(depois.map((d) => d.totalNovo));
  const doAditivo = depois.filter((d) => d.item.aditivoId === aditivoId).map((d) => ({ ...d.item, total: d.totalNovo }));
  // Ajustes de valor de parcela entram no total do evento, mas não são serviços nem geram parcela nova.
  const ajustes = doAditivo.filter(ehAjusteDeParcela);
  const diferenca = Number((valorNovo - valorAnterior).toFixed(2));
  return {
    incluidos: doAditivo.filter((i) => !ehAjusteDeParcela(i)),
    ajustes,
    removidos,
    alterados,
    convidados,
    convidadosNovos,
    mudouConvidados,
    valorAnterior,
    valorNovo,
    diferenca,
    diferencaServicos: Number((diferenca - soma(ajustes.map((a) => a.total))).toFixed(2)),
  };
}

function tabelaDeAlterados(alterados) {
  const linhas = alterados
    .map(({ item, alteracao, precoNovo, totalNovo }) => {
      const mudouPreco = alteracao.precoUnitarioNovo !== null && alteracao.precoUnitarioNovo !== undefined;
      const opcoes = alteracao.alteraOpcoes
        ? linhaDeOpcoes({ nome: item.nome, servico: { opcoes: [true] }, opcoes: alteracao.opcoesNovas ?? [] }, 5)
        : "";
      return `
        <tr>
          <td>${escaparHtml(item?.nome || "—")}</td>
          <td>${valorMonetario(item.precoUnitario)}</td>
          <td>${mudouPreco ? valorMonetario(precoNovo) : "Sem alteração"}</td>
          <td>${valorMonetario(item.total)}</td>
          <td>${valorMonetario(totalNovo)}</td>
        </tr>
        ${opcoes}
      `;
    })
    .join("");
  return `
      <table>
        <thead>
          <tr>
            <th>Serviço / Produto</th>
            <th>Preço unitário anterior</th>
            <th>Preço unitário novo</th>
            <th>Valor total anterior</th>
            <th>Valor total novo</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>`;
}

function tabelaDeItens(itens) {
  const linhas = itens
    .map((item) => {
      const unidade = item?.unidade ?? "";
      const quantidade =
        unidade.toLowerCase() === "por pessoa"
          ? "Conforme número de convidados"
          : item?.servico?.vaiEscolherQtd
            ? `${escaparHtml(item?.quantidade || "—")} ${escaparHtml(unidade)}`
            : "";
      return `
        <tr>
          <td>${escaparHtml(item?.nome || "—")}</td>
          <td>${escaparHtml(item?.fornecedor?.nome || "—")}</td>
          <td>${quantidade}</td>
          <td>${textoComQuebraDeLinha(item?.descricao || "")}</td>
          <td>${precoOuACombinar(item, item?.precoUnitario)}</td>
          <td>${precoOuACombinar(item, item?.total)}</td>
        </tr>
        ${linhaDeOpcoes(item)}
      `;
    })
    .join("");
  return `
      <table>
        <thead>
          <tr>
            <th>Serviço / Produto</th>
            <th>Responsável / Fornecedor</th>
            <th>Quantidade</th>
            <th>Descrição</th>
            <th>Preço unitário</th>
            <th>Valor total</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>`;
}

// Rótulo da parcela (ex.: "3/5") a partir do item do aditivo.
function rotuloDaParcela(parcela) {
  if (!parcela) return "—";
  const numero = parcela.numeroParcela
    ? `${parcela.numeroParcela}${parcela.totalParcelas ? `/${parcela.totalParcelas}` : ""}`
    : "—";
  return `${escaparHtml(numero)}${parcela.descricao ? ` (${escaparHtml(parcela.descricao)})` : ""}`;
}

// Parcelas que mudaram neste aditivo, uma linha por parcela: valor (a parcela já está com o valor novo, e o total do
// evento acompanha a soma das diferenças), vencimento (quando o administrador aprovou uma prorrogação) e as justificativas
// do contratante e do prestador.
function tabelaDeAlteracoesDeParcela(itens, pagamentos = []) {
  const linhas = itens
    .map((item) => {
      const parcela = pagamentos.find((p) => p.id === parcelaDoAjuste(item));
      const dados = dadosDoItemDeParcela(item);
      const diferenca = Number(item.total);
      const novo = parcela ? Number(parcela.valor) : null;
      return `
        <tr>
          <td>${rotuloDaParcela(parcela)}</td>
          <td>${diferenca !== 0 && novo !== null ? valorMonetario(novo - diferenca) : "Sem alteração"}</td>
          <td>${diferenca !== 0 && novo !== null ? `${valorMonetario(novo)} (${valorMonetario(diferenca)})` : "Sem alteração"}</td>
          <td>${escaparHtml(dados.vencimentoDe ?? "Sem alteração")}</td>
          <td>${escaparHtml(dados.vencimentoPara ?? "Sem alteração")}</td>
          <td>${escaparHtml(dados.justificativaCliente || "—")}</td>
          <td>${escaparHtml(dados.justificativaOrganizacao || "—")}</td>
        </tr>`;
    })
    .join("");
  return `
      <table>
        <thead>
          <tr>
            <th>Parcela</th>
            <th>Valor anterior</th>
            <th>Novo valor (diferença)</th>
            <th>Vencimento anterior</th>
            <th>Novo vencimento</th>
            <th>Justificativa do contratante</th>
            <th>Justificativa do prestador</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>`;
}

function descreverDiferenca(diferenca) {
  if (diferenca > 0) return `o que representa um acréscimo de <strong>${valorMonetario(diferenca)}</strong> no valor do evento`;
  if (diferenca < 0) return `o que representa uma redução de <strong>${valorMonetario(-diferenca)}</strong> no valor do evento`;
  return "sem diferença no valor do evento";
}

function pagamentoDaDiferenca(diferenca, parcelas, valorNovo, pagamentos = [], comAjustes = false) {
  const permanecem = comAjustes
    ? "As parcelas relacionadas na Cláusula 1 já valem com as alterações indicadas; as demais parcelas do contrato original permanecem inalteradas."
    : "As parcelas do contrato original permanecem inalteradas.";
  if (diferenca > 0) {
    return `O valor adicional será pago em ${condicoesDePagamento(diferenca, parcelas)}, em reais (R$), por meio das formas de pagamento disponíveis na plataforma. ${permanecem}`;
  }
  if (diferenca < 0) {
    const reducao = -diferenca;
    // Mesma conta feita na confirmação: o que o cliente pagou, descontadas as devoluções já feitas ou a fazer.
    const soma = (lista) => lista.reduce((acc, p) => acc + Number(p.valor || 0), 0);
    const pago =
      soma(pagamentos.filter((p) => p.status === "PAGO" && !ehDevolucao(p))) -
      soma(pagamentos.filter((p) => ehDevolucao(p) && p.status !== "CANCELADO"));
    if (pago >= valorNovo) {
      const aDevolver = Number((pago - valorNovo).toFixed(2));
      const devolucao =
        aDevolver > 0 ? ` e ${valorMonetario(aDevolver)}, pagos acima do novo valor, serão devolvidos ao contratante` : "";
      return `Não há valor adicional a pagar. Como já foram pagos ${valorMonetario(pago)}, o novo valor do evento está quitado: as parcelas em aberto serão excluídas${devolucao}.`;
    }
    return `Não há valor adicional a pagar. A redução de ${valorMonetario(reducao)} será descontada das parcelas em aberto, proporcionalmente ao valor de cada uma.`;
  }
  return comAjustes
    ? "Não há outro valor a pagar além das alterações nas parcelas relacionadas na Cláusula 1, que já valem como indicado. As demais parcelas do contrato original permanecem inalteradas."
    : "Não há valor adicional a pagar. As parcelas do contrato original permanecem inalteradas.";
}

export default function gerarAditivo({ evento, aditivo, emitidoEm }) {
  const numero = escaparHtml(aditivo?.numero);
  const nomeEvento = escaparHtml(evento?.nome || "Evento");
  const nomeCliente = escaparHtml(evento?.cliente?.nome || "—");
  const documentoCliente = escaparHtml(evento?.cliente?.documento || "—");
  const telefoneCliente = escaparHtml(evento?.cliente?.contato || "—");
  const emailCliente = escaparHtml(evento?.cliente?.email || "—");
  const nomePrestador = escaparHtml(evento?.prestador?.nome || LINHA_EM_BRANCO);
  const documentoPrestador = escaparHtml(evento?.prestador?.documento || "________________________");
  const dataEvento = escaparHtml(evento?.dataEvento || "—");
  const horarioInicio = escaparHtml(evento?.horarioInicio || "—");
  const dataTermino = escaparHtml(evento?.dataTermino || "—");
  const dataEmissao = escaparHtml(emitidoEm || "—");
  const parcelas = Math.max(1, Number(aditivo?.parcelas) || 1);
  const { incluidos, ajustes, removidos, alterados, convidados, convidadosNovos, mudouConvidados, valorAnterior, valorNovo, diferenca, diferencaServicos } = resumirAditivo(
    evento?.itens,
    aditivo,
    evento?.quantidadeConvidados
  );
  const somaDe = (itens) => itens.reduce((acc, item) => acc + Number(item?.total || 0), 0);

  const inclusao = incluidos.length
    ? `
      <p>
        O presente aditivo visa incluir no contrato do evento
        <strong>${nomeEvento}</strong> os serviços relacionados abaixo, que
        passam a integrar o objeto do contrato anterior nas quantidades e
        valores indicados.
      </p>
      ${tabelaDeItens(incluidos)}
      <div class="total">
        Valor dos serviços incluídos: ${valorMonetario(somaDe(incluidos))}
      </div>`
    : "";
  const remocao = removidos.length
    ? `
      <p>
        O presente aditivo ${incluidos.length ? "também " : ""}visa remover do
        contrato do evento <strong>${nomeEvento}</strong> os serviços
        relacionados abaixo, que deixam de integrar o objeto do contrato
        anterior.
      </p>
      ${tabelaDeItens(removidos)}
      <div class="total">
        Valor dos serviços removidos: ${valorMonetario(somaDe(removidos))}
      </div>`
    : "";
  const mudancaDeConvidados = mudouConvidados
    ? `
      <p>
        O presente aditivo ${incluidos.length || removidos.length ? "também " : ""}altera o número
        de convidados do evento de <strong>${escaparHtml(convidados)}</strong> para
        <strong>${escaparHtml(convidadosNovos)}</strong>; os serviços cobrados por pessoa passam a
        ser calculados com o novo número.
      </p>`
    : "";
  const alteracao = alterados.length
    ? `
      <p>
        O presente aditivo ${incluidos.length || removidos.length || mudouConvidados ? "também " : ""}altera os
        serviços já contratados relacionados abaixo, que passam a valer com
        os preços e as opções indicados.
      </p>
      ${tabelaDeAlterados(alterados)}`
    : "";

  const temOutrasMudancas = incluidos.length > 0 || removidos.length > 0 || mudouConvidados || alterados.length > 0;
  const mudouValorDeParcela = ajustes.some((a) => Number(a.total) !== 0);
  const ajusteDeParcelas = ajustes.length
    ? `
      <p>
        O presente aditivo ${temOutrasMudancas ? "também " : ""}registra alterações nas parcelas do evento
        <strong>${nomeEvento}</strong> relacionadas abaixo, com a justificativa do contratante (nos pedidos de prorrogação)
        e a do prestador. As parcelas${mudouValorDeParcela ? " e o valor total do evento" : ""} já refletem essas
        alterações; o contratante manifesta ciência e concordância com a assinatura deste aditivo.
      </p>
      ${tabelaDeAlteracoesDeParcela(ajustes, evento?.pagamentos)}
      ${
        mudouValorDeParcela
          ? `<div class="total">Variação no valor do evento: ${valorMonetario(somaDe(ajustes))}</div>`
          : ""
      }`
    : "";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Aditivo nº ${numero} — ${nomeEvento}</title>

  <style>
${ESTILO_DOCUMENTO}
  </style>
</head>

<body>
  <main class="pagina">

    <div class="no-print">
      <button type="button" onclick="window.print()">
        Imprimir / Salvar em PDF
      </button>
    </div>

    <header class="cabecalho">
      <h1>Aditivo nº ${numero} ao Contrato de Prestação de Serviços</h1>
      <h2>Realização de Evento — ${nomeEvento}</h2>
    </header>

    <section class="identificacao">
      <p><strong>Para:</strong> Contratante</p>
      <p><strong>Nome:</strong> ${nomeCliente}</p>
      <p><strong>CPF/CNPJ:</strong> ${documentoCliente}</p>
      <p><strong>Endereço:</strong> ${LINHA_EM_BRANCO}</p>
      <p><strong>Telefone:</strong> ${telefoneCliente}</p>
      <p><strong>E-mail:</strong> ${emailCliente}</p>
    </section>

    <section class="identificacao">
      <p><strong>De:</strong> Prestador de Serviços</p>
      <p><strong>Nome:</strong> ${nomePrestador}</p>
      <p><strong>Endereço:</strong> ${LINHA_EM_BRANCO}</p>
    </section>

    <section class="secao">
      <h3>INTRODUÇÃO</h3>
      <p>
        Este aditivo tem como objetivo alterar e complementar os termos do
        contrato de prestação de serviços celebrado entre as partes, conforme
        as disposições abaixo.
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA 1 — OBJETO DO ADITIVO</h3>
      ${inclusao || remocao || mudancaDeConvidados || alteracao || ajusteDeParcelas ? `${inclusao}${remocao}${mudancaDeConvidados}${alteracao}${ajusteDeParcelas}` : "<p>Este aditivo não inclui, remove nem altera serviços.</p>"}
    </section>

    <section class="secao">
      <h3>CLÁUSULA 2 — VALOR E CONDIÇÕES DE PAGAMENTO</h3>
      <p>
        O valor dos serviços será alterado de
        <strong>${valorMonetario(valorAnterior)}</strong> para
        <strong>${valorMonetario(valorNovo)}</strong>, ${descreverDiferenca(diferenca)}.
      </p>
      <p>${pagamentoDaDiferenca(diferencaServicos, parcelas, valorNovo, evento?.pagamentos, ajustes.length > 0)}</p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA 3 — PRAZO</h3>
      <p>
        O prazo para a execução dos serviços será o mesmo do evento, sem
        ampliação, iniciando em ${dataEvento} às ${horarioInicio} e término em
        ${dataTermino}.
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA 4 — RESPONSABILIDADES</h3>
      <p>
        As partes continuam responsáveis pelo cumprimento das obrigações
        estabelecidas no contrato original, na medida em que não forem
        alteradas por este aditivo.
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA 5 — VIGÊNCIA</h3>
      <p>
        Este aditivo entra em vigor na data de sua assinatura e passa a
        integrar o contrato original como se nele estivesse escrito.
      </p>
      <p style="margin-top: 26px;">Feito em ${dataEmissao}.</p>
    </section>

    <section class="assinaturas">
      <div class="assinatura">
        <strong>${nomeCliente}</strong>
        <span>CONTRATANTE</span>
        <span>CPF/CNPJ: ${documentoCliente}</span>
      </div>

      <div class="assinatura">
        <strong>${nomePrestador}</strong>
        <span>PRESTADOR DE SERVIÇOS</span>
        <span>CPF/CNPJ: ${documentoPrestador}</span>
      </div>
    </section>

    <footer class="rodape">
      Documento gerado eletronicamente em ${dataEmissao}.
    </footer>

  </main>
</body>
</html>`;
}
