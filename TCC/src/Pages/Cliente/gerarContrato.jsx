import { precoACombinar } from "#lib/preco.js";

export function escaparHtml(valor) {
  return String(valor ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function valorMonetario(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function textoComQuebraDeLinha(valor) {
  return escaparHtml(valor).replace(/\n/g, "  ");
}


export const precoOuACombinar = (item, valor) => (precoACombinar(item) ? "A combinar" : valorMonetario(valor));

// Checklist das opções escolhidas, numa linha abaixo do item; só para serviços que têm opções.
export function linhaDeOpcoes(item, colunas = 6) {
  const doServico = item?.servico?.opcoes ?? item?.opcoesDoServico ?? [];
  if (doServico.length === 0) return "";
  const escolhidas = item?.opcoes ?? [];
  // Opções novas pedidas pelo cliente que o fornecedor ainda não aprovou.
  const pedidas = (item?.opcoesSolicitadas ?? []).filter((s) => s.status === "PENDENTE");
  const descricao = (o) => (o.descricao ? ` — ${textoComQuebraDeLinha(o.descricao)}` : "");
  const lista =
    escolhidas.length || pedidas.length
      ? [
          ...escolhidas.map((o) => `<li>☑ <strong>${escaparHtml(o.nome)}</strong>${descricao(o)}</li>`),
          ...pedidas.map(
            (o) =>
              `<li>☐ <strong>${escaparHtml(o.nome)}</strong>${descricao(o)} <em>(solicitada ao fornecedor, aguardando aprovação)</em></li>`
          ),
        ].join("")
      : "<li>Nenhuma opção escolhida.</li>";
  return `
        <tr class="opcoes">
          <td colspan="${colunas}">
            <span class="opcoes-titulo">Opções escolhidas em ${escaparHtml(item?.nome || "—")}:</span>
            <ul class="checklist">${lista}</ul>
          </td>
        </tr>
      `;
}

// Visual comum ao contrato e aos aditivos.
export const ESTILO_DOCUMENTO = `
    @page {
      size: A4;
      margin: 2cm;
    }

    :root {
      --texto: #1f2937;
      --texto-secundario: #4b5563;
      --borda: #cbd5e1;
      --fundo-cabecalho: #f1f5f9;
      --fundo-destaque: #f8fafc;
      --primaria: #0f172a;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      color: var(--texto);
      background: #ffffff;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 12px;
      line-height: 1.55;
    }

    .pagina {
      max-width: 900px;
      margin: 0 auto;
      padding: 36px 44px;
    }

    .no-print {
      margin-bottom: 24px;
      text-align: right;
    }

    .no-print button {
      border: 0;
      border-radius: 6px;
      padding: 10px 16px;
      color: #ffffff;
      background: #2563eb;
      cursor: pointer;
      font-size: 13px;
    }

    .cabecalho {
      margin-bottom: 28px;
      text-align: center;
      border-bottom: 2px solid var(--primaria);
      padding-bottom: 18px;
    }

    .cabecalho h1 {
      margin: 0 0 8px;
      color: var(--primaria);
      font-size: 20px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }

    .cabecalho h2 {
      margin: 0;
      color: var(--texto-secundario);
      font-size: 14px;
      font-weight: normal;
    }

    .identificacao {
      padding: 14px 16px;
      margin-bottom: 22px;
      border: 1px solid var(--borda);
      border-radius: 5px;
      background: var(--fundo-destaque);
    }

    .identificacao p {
      margin: 4px 0;
    }

    .secao {
      margin-top: 22px;
      page-break-inside: avoid;
    }

    .secao h3 {
      margin: 0 0 9px;
      color: var(--primaria);
      font-size: 14px;
      border-bottom: 1px solid var(--borda);
      padding-bottom: 5px;
    }

    .secao p {
      margin: 7px 0;
      text-align: justify;
    }

    .secao ol {
      margin-top: 8px;
      padding-left: 22px;
    }

    .secao li {
      margin-bottom: 7px;
      text-align: justify;
    }

    table {
      width: 100%;
      margin-top: 12px;
      border-collapse: collapse;
      page-break-inside: auto;
    }

    thead {
      display: table-header-group;
    }

    tr {
      page-break-inside: avoid;
      page-break-after: auto;
    }

    th,
    td {
      padding: 8px;
      border: 1px solid var(--borda);
      text-align: left;
      vertical-align: top;
    }

    th {
      color: var(--primaria);
      background: var(--fundo-cabecalho);
      font-size: 11px;
    }

    td {
      font-size: 11px;
    }

    tr.opcoes td {
      background: var(--fundo-destaque);
    }

    .opcoes-titulo {
      font-weight: bold;
      color: var(--texto-secundario);
    }

    .checklist {
      list-style: none;
      margin: 4px 0 0;
      padding: 0;
    }

    .checklist li {
      margin: 2px 0;
    }

    .total {
      margin-top: 14px;
      padding: 12px 14px;
      border: 1px solid var(--borda);
      background: var(--fundo-destaque);
      text-align: right;
      font-size: 15px;
      font-weight: bold;
    }

    .observacao {
      color: var(--texto-secundario);
      font-size: 11px;
      font-style: italic;
    }

    .assinaturas {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 54px;
      margin-top: 70px;
      page-break-inside: avoid;
    }

    .assinatura {
      padding-top: 10px;
      border-top: 1px solid #111827;
      text-align: center;
    }

    .assinatura strong {
      display: block;
      margin-bottom: 4px;
    }

    .rodape {
      margin-top: 36px;
      color: var(--texto-secundario);
      text-align: center;
      font-size: 10px;
    }

    @media print {
      .no-print {
        display: none;
      }

      .pagina {
        max-width: none;
        padding: 0;
      }

      a {
        color: inherit;
        text-decoration: none;
      }
    }

    @media (max-width: 650px) {
      .pagina {
        padding: 20px;
      }

      .assinaturas {
        grid-template-columns: 1fr;
        gap: 60px;
      }

      table {
        font-size: 10px;
      }

      th,
      td {
        padding: 5px;
      }
    }
`;

export default async function gerarContrato({
  evento,
  itens = [],
  valorTotal,
  emitidoEm,
}) {
  const nomeEvento = escaparHtml(evento?.nome || "Evento");
  const nomeCliente = escaparHtml(evento?.cliente?.nome || "—");
  const documentoCliente = escaparHtml(
    evento.cliente?.documento || "—"
  );
  const emailCliente = escaparHtml(evento.cliente?.email || "—");
  const contatoCliente = escaparHtml(evento.cliente?.contato || "—");

  const linhas = itens
    .map((item) => {
      const nome = escaparHtml(item?.nome || "—");
      const fornecedor = escaparHtml(item?.fornecedor?.nome || "—");
      const unidade = item?.unidade ?? "";
      const vaiEscolherQtd = item?.servico?.vaiEscolherQtd ?? item?.vaiEscolherQtd;
      const quantidade =
        unidade.toLowerCase() === "por pessoa"
          ? "Conforme número de convidados"
          : vaiEscolherQtd
            ? `${escaparHtml(item?.quantidade || "—")} ${escaparHtml(unidade)}`
            : "";
      const detalhesdoItem = textoComQuebraDeLinha(item?.descricao || "");

      return `
        <tr>
          <td>${nome}</td>
          <td>${fornecedor}</td>
          <td>${quantidade}</td>
          <td>${detalhesdoItem}</td>
          <td>${precoOuACombinar(item, item?.precoUnitario)}</td>
          <td>${precoOuACombinar(item, item?.valorTotal)}</td>
        </tr>
        ${linhaDeOpcoes(item)}
      `;
    })
    .join("");

  const dataEvento = escaparHtml(evento?.dataEvento || "—");
  const horarioInicio = escaparHtml(evento?.horarioInicio || "—");
  const horarioTermino = escaparHtml(evento?.horarioTermino || "—");
  const localEvento = escaparHtml(evento?.local || "—");
  const quantidadeConvidados = escaparHtml(
    evento?.quantidadeConvidados || "—"
  );
  const acessibilidade = textoComQuebraDeLinha(
    evento?.necessidadeAcessibilidade || "Não informado"
  );
  const detalhes = textoComQuebraDeLinha(
    evento?.detalhes || "Não informado"
  );
  const dataEmissao = escaparHtml(emitidoEm || "—");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Contrato de Evento — ${nomeEvento}</title>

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
      <h1>Instrumento Particular de Contratação de Serviços</h1>
      <h2>Realização de Evento — ${nomeEvento}</h2>
    </header>

    <section class="identificacao">
      <p>
        <strong>Data de emissão:</strong> ${dataEmissao}
      </p>
      <p>
        <strong>Contratante:</strong> ${nomeCliente}
      </p>
      <p>
        <strong>CPF/CNPJ:</strong> ${documentoCliente}
      </p>
      <p>
        <strong>Email:</strong> ${emailCliente}
      </p>
      <p>
        <strong>Contato:</strong> ${contatoCliente}
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA PRIMEIRA — DO OBJETO</h3>

      <p>
        O presente instrumento tem por objeto a contratação de serviços,
        produtos e/ou fornecimentos necessários à realização do evento
        denominado <strong>${nomeEvento}</strong>, conforme as condições,
        especificações e valores descritos neste contrato.
      </p>

      <p>
        A contratação compreenderá exclusivamente os serviços e itens
        expressamente relacionados na tabela abaixo, observadas as
        quantidades, unidades, valores unitários e valores totais indicados.
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA SEGUNDA — DAS INFORMAÇÕES DO EVENTO</h3>

      <table>
        <tbody>
          <tr>
            <th style="width: 25%;">Local</th>
            <td>${localEvento}</td>
          </tr>
          <tr>
            <th>Data</th>
            <td>${dataEvento}</td>
          </tr>
          <tr>
            <th>Horário</th>
            <td>${horarioInicio} às ${horarioTermino}</td>
          </tr>
          <tr>
            <th>Quantidade estimada de convidados</th>
            <td>${quantidadeConvidados}</td>
          </tr>
          <tr>
            <th>Necessidades de acessibilidade</th>
            <td>${acessibilidade}</td>
          </tr>
          <tr>
            <th>Detalhes e observações</th>
            <td>${detalhes}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="secao">
      <h3>CLÁUSULA TERCEIRA — DOS SERVIÇOS E FORNECIMENTOS CONTRATADOS</h3>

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

        <tbody>
          ${
            linhas ||
            `<tr>
              <td colspan="6" style="text-align: center;">
                Nenhum item contratado foi informado.
              </td>
            </tr>`
          }
        </tbody>
      </table>

      <div class="total">
        Valor total da contratação:
        ${valorMonetario(valorTotal)}
      </div>

      <p class="observacao">
        Os valores acima correspondem às informações registradas no momento da
        emissão deste instrumento. Eventuais serviços adicionais, alterações
        de escopo ou despesas extraordinárias deverão ser previamente
        aprovados pelas partes e formalizados por escrito.
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA QUARTA — DO PREÇO E DAS CONDIÇÕES DE PAGAMENTO</h3>

      <p>
        Pela execução dos serviços e/ou fornecimento dos produtos descritos
        neste contrato, a Contratante pagará o valor total de
        <strong>${valorMonetario(valorTotal)}</strong>.
      </p>

      <p>
        A forma, os prazos e as condições de pagamento deverão ser definidos
        pelas partes e poderão constar em proposta comercial, orçamento,
        comprovante ou documento complementar vinculado a este contrato.
      </p>

      <p>
        Nenhum serviço ou item adicional será considerado contratado sem a
        prévia concordância da Contratante quanto ao respectivo escopo e
        preço.
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA QUINTA — DAS OBRIGAÇÕES DA CONTRATANTE</h3>

      <ol>
        <li>
          Fornecer informações corretas e completas para a execução dos
          serviços contratados;
        </li>
        <li>
          Efetuar os pagamentos nas condições e nos prazos acordados;
        </li>
        <li>
          Comunicar, com antecedência razoável, quaisquer alterações
          relevantes relacionadas ao evento;
        </li>
        <li>
          Disponibilizar acesso ao local do evento, quando necessário, bem como
          as informações indispensáveis à execução dos serviços;
        </li>
        <li>
          Responsabilizar-se pelas informações relativas ao número de
          convidados, horários, restrições e demais condições fornecidas à
          Contratada.
        </li>
      </ol>
    </section>

    <section class="secao">
      <h3>CLÁUSULA SEXTA — DAS OBRIGAÇÕES DA CONTRATADA E DOS FORNECEDORES</h3>

      <ol>
        <li>
          Executar os serviços contratados de acordo com as especificações
          descritas neste instrumento;
        </li>
        <li>
          Empregar diligência, boa-fé e padrões compatíveis com a natureza dos
          serviços contratados;
        </li>
        <li>
          Comunicar à Contratante qualquer fato que possa comprometer a
          execução do objeto contratado;
        </li>
        <li>
          Respeitar as normas de segurança, acesso e funcionamento aplicáveis
          ao local do evento;
        </li>
        <li>
          Responsabilizar-se pelos serviços que estiverem sob sua execução
          direta, observados os limites legais e contratuais aplicáveis.
        </li>
      </ol>
    </section>

    <section class="secao">
      <h3>CLÁUSULA SÉTIMA — DAS ALTERAÇÕES E DOS SERVIÇOS ADICIONAIS</h3>

      <p>
        Qualquer alteração de data, horário, local, quantidade de convidados,
        itens contratados ou especificações dos serviços dependerá de
        disponibilidade operacional e de prévia aprovação entre as partes.
      </p>

      <p>
        As alterações poderão resultar em revisão do preço, do prazo ou das
        condições de execução, devendo ser registradas por escrito, inclusive
        por meio eletrônico que permita comprovar a manifestação das partes.
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA OITAVA — DO CANCELAMENTO E DA RESCISÃO</h3>

      <p>
        O cancelamento ou a rescisão deste contrato deverá ser comunicado por
        escrito. Eventuais valores já pagos, despesas assumidas, serviços
        executados e penalidades aplicáveis deverão observar o que for
        previamente acordado entre as partes e a legislação vigente.
      </p>

      <p>
        O inadimplemento de qualquer obrigação contratual poderá ensejar a
        suspensão dos serviços ou a rescisão do contrato, sem prejuízo da
        apuração de perdas e danos eventualmente cabíveis.
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA NONA — DO CASO FORTUITO E DA FORÇA MAIOR</h3>

      <p>
        Nenhuma das partes será responsabilizada pelo descumprimento de
        obrigação que resulte de caso fortuito ou força maior, nos termos da
        legislação aplicável, desde que o fato seja comunicado à outra parte
        assim que possível e sejam adotadas medidas razoáveis para reduzir
        seus efeitos.
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA DÉCIMA — DA PROTEÇÃO DE DADOS PESSOAIS</h3>

      <p>
        As partes comprometem-se a tratar os dados pessoais eventualmente
        compartilhados em razão deste contrato exclusivamente para finalidades
        relacionadas à sua execução, observando a legislação aplicável,
        inclusive a Lei nº 13.709/2018 — Lei Geral de Proteção de Dados
        Pessoais (LGPD).
      </p>
    </section>

    <section class="secao">
      <h3>CLÁUSULA DÉCIMA PRIMEIRA — DAS DISPOSIÇÕES GERAIS</h3>

      <ol>
        <li>
          Este instrumento representa as condições registradas para a
          contratação do evento na data de sua emissão;
        </li>
        <li>
          A eventual tolerância de uma parte quanto ao descumprimento de
          qualquer obrigação não constituirá renúncia ou alteração contratual;
        </li>
        <li>
          Caso qualquer disposição deste contrato seja considerada inválida,
          as demais disposições permanecerão em pleno vigor;
        </li>
        <li>
          Comunicações e aprovações realizadas por meios eletrônicos poderão
          ser utilizadas como meio de comprovação, desde que seja possível
          identificar sua autoria e integridade.
        </li>
      </ol>
    </section>

    <section class="secao">
      <h3>CLÁUSULA DÉCIMA SEGUNDA — DO FORO</h3>

      <p>
        Fica eleito o foro da comarca de
        <strong>________________________________________</strong>,
        Estado de <strong>________</strong>, para dirimir eventuais dúvidas ou
        controvérsias decorrentes deste contrato, ressalvadas as hipóteses de
        competência legal obrigatória.
      </p>
    </section>

    <section class="secao">
      <p>
        E, por estarem de acordo com as condições acima, as partes firmam o
        presente instrumento, física ou eletronicamente, para que produza seus
        efeitos legais.
      </p>

      <p style="margin-top: 26px;">
        Local e data:
        ________________________________________________
      </p>
    </section>

    <section class="assinaturas">
      <div class="assinatura">
        <strong>${nomeCliente}</strong>
        <span>CONTRATANTE</span>
          

        <span>CPF/CNPJ: ${documentoCliente}</span>
      </div>

      <div class="assinatura">
        <strong>________________________________</strong>
        <span>CONTRATADA / RESPONSÁVEL</span>
          

        <span>CPF/CNPJ: ________________________</span>
      </div>
    </section>

    <footer class="rodape">
      Documento gerado eletronicamente em ${dataEmissao}.
    </footer>

  </main>
</body>
</html>`;
}
