import { useRef } from "react";
import { useReactToPrint } from "react-to-print";

export default function gerarContrato({ evento, itens, valorTotal, emitidoEm }){
    const doc = useRef();
    const handlePrint = useReactToPrint({
        content: ()=> doc.current,
    })
    const linhas = itens
    .map(
      (i) => `
      <tr>
        <td>${i.descricao}</td>
        <td>${i.quantidade} ${i.unidade}</td>
        <td>R$ ${Number(i.precoUnitario).toFixed(2)}</td>
        <td>R$ ${Number(i.valorTotal).toFixed(2)}</td>
      </tr>`
    )
    .join("");

  return( 
  <div className="m-10 font-['Arial',sans-serif] text-slate-800">
    <button onClick={handlePrint}>Imprimir/Salvar em PDF</button>

  <h1 className="text-[22px] font-bold">Proposta / Contrato de Evento — ${evento.nome}</h1>
  <p className="text-[13px] text-slate-600">Emitido em ${emitidoEm}</p>
  <p className="text-[13px] text-slate-600"><strong>Local:</strong> ${evento.local}</p>
  <p className="text-[13px] text-slate-600"><strong>Data:</strong> ${evento.dataEvento} &nbsp; <strong>Horário:</strong> ${evento.horarioInicio} – ${evento.horarioTermino}</p>
  <p className="text-[13px] text-slate-600"><strong>Convidados:</strong> ${evento.quantidadeConvidados}</p>
  <p className="text-[13px] text-slate-600"><strong>Acessibilidade:</strong> ${evento.necessidadeAcessibilidade || "—"}</p>
  <p className="text-[13px] text-slate-600"><strong>Observações:</strong> ${evento.observacao || "—"}</p>
  <table className="mt-4 w-full border-collapse">
    <thead>
        <tr>
            <th className="border border-slate-300 bg-slate-100 p-2 text-left text-[13px] font-bold">Serviço</th>
            <th className="border border-slate-300 bg-slate-100 p-2 text-left text-[13px] font-bold">Qtd.</th>
            <th className="border border-slate-300 bg-slate-100 p-2 text-left text-[13px] font-bold">Preço unit.</th>
            <th className="border border-slate-300 bg-slate-100 p-2 text-left text-[13px] font-bold">Total</th>
            </tr>
            </thead>
  <tbody>${linhas || '<tr><td colspan="4" className="border border-slate-300 p-2 text-[13px]">Nenhum item</td></tr>'}</tbody></table>
  <p className="mt-4 text-base font-bold">Valor total proposto: R$ ${Number(valorTotal).toFixed(2)}</p>
</div>
);

}