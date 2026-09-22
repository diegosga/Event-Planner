export default async function gerarContrato({ evento, itens, valorTotal, emitidoEm }) {
  const linhas = itens
    .map(
     
      (i) => 
         i.unidade!=="por pessoa"?`
      <tr>
        <td>${i.nome}</td>
        <td>${i.quantidade} ${i.unidade}</td>
        <td>R$ ${Number(i.precoUnitario).toFixed(2)}</td>
        <td>R$ ${Number(i.valorTotal).toFixed(2)}</td>
      </tr>`:`
      <tr>
        <td>${i.nome}</td>
        <td></td>
        <td>R$ ${Number(i.precoUnitario).toFixed(2)}</td>
        <td>R$ ${Number(i.valorTotal).toFixed(2)}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8" /><title>Contrato — ${evento.nome}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 40px; color: #1e293b; }
  h1 { font-size: 22px; } table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px; font-size: 13px; text-align: left; }
  th { background: #f1f5f9; } .total { font-size: 16px; margin-top: 16px; font-weight: bold; }
  .meta { font-size: 13px; color: #475569; }
  .no-print { margin-bottom: 16px; }
  @media print { .no-print { display: none; } }
</style></head>
<body>
  <div class="no-print"><button onclick="window.print()">Imprimir/Salvar em PDF</button></div>
  <h1>Proposta / Contrato de Evento — ${evento.nome}</h1>
  <p class="meta">Emitido em ${emitidoEm}</p>
  <p><strong>Local:</strong> ${evento.local}</p>
  <p><strong>Data:</strong> ${evento.dataEvento} &nbsp; <strong>Horário:</strong> ${evento.horarioInicio} – ${evento.horarioTermino}</p>
  <p><strong>Convidados:</strong> ${evento.quantidadeConvidados}</p>
  <p><strong>Acessibilidade:</strong> ${evento.necessidadeAcessibilidade || "—"}</p>
  <p><strong>Detalhes:</strong> ${evento.detalhes || "—"}</p>
  <table><thead><tr><th>Serviço</th><th>Qtd.</th><th>Preço unit.</th><th>Total</th></tr></thead>
  <tbody>${linhas || '<tr><td colspan="4">Nenhum item</td></tr>'}</tbody></table>
  <p class="total">Valor total proposto: R$ ${Number(valorTotal).toFixed(2)}</p>
</body></html>`;
}
