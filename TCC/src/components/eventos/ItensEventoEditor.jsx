import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "#lib/api.js";
const unidadeDoServico = (servico) =>
  servico.porPessoa ? "por pessoa" : servico.vaiEscolherQtd ? servico.unidade || "" : "";

// O aluguel do espaço é obrigatório: ignora maiúsculas/minúsculas e espaços extras.
const ehAluguelDoEspaco = (item) =>
  [item.nome, item.servico?.nome].some((nome) => nome?.trim().toLowerCase() === "aluguel do espaço");

export function ItensEventoEditor({ eventoId, token, itens,role, editable,qtdConvidados, onItensChange }) {
  const [servicosDisponiveis, setServicosDisponiveis] = useState([]);
  const [servicoSelecionado, setServicoSelecionado] = useState("");
  const [erro, setErro] = useState("");
  const [desc, setDesc] = useState("");
  const [quantidade, setQuantidade] = useState(1);
  const [totalpPessoa, setTotalPPessoa]= useState(0)

  const [descricoesEmEdicao, setDescricoesEmEdicao] = useState({});
  useEffect(() => {
    if (!editable) return;
    apiFetch("/servicos", { token })
      .then((data) => setServicosDisponiveis(Array.isArray(data) ? data : []))
      .catch(() => setServicosDisponiveis([]));
      
}, [editable, token]);

  // Cada serviço só pode aparecer uma vez no evento.
  const servicosNaoAdicionados = useMemo(() => {
    const jaAdicionados = new Set(itens.map((i) => i.servicoId));
    return servicosDisponiveis.filter((s) => !jaAdicionados.has(s.id));
  }, [servicosDisponiveis, itens]);

  const servicoEscolhido = servicosDisponiveis.find((s) => String(s.id) === servicoSelecionado);

  const valorTotal = useMemo(
    () => itens.reduce((acc, i) => acc + Number(i.total), 0),
    [itens]
  );

  useEffect(() => {
    if (!editable) return;
    const itensPorPessoa = itens.filter((item) => item.unidade === "por pessoa");
    if (itensPorPessoa.length === 0) return;

      itensPorPessoa.forEach((item) => {
        const novoTotal = Number(
          (Number(item.quantidade) * Number(item.precoUnitario) * Math.max(0, qtdConvidados)).toFixed(2)
        );
          salvarItem(item, "total", novoTotal);

      });

  }, [qtdConvidados]);


  const salvarItem = async (item, campo, valor) => {
    setErro("");

    const quantidade = campo === "quantidade" ? Number(valor) : Number(item.quantidade);
    const precoUnitario = campo === "precoUnitario" ? Number(valor) : Number(item.precoUnitario);
    const totalPorPessoa = campo ==="total" ? Number(valor): Number(item.total)
    const total= item.unidade==="por pessoa"? totalPorPessoa: quantidade * precoUnitario
    const descricao = campo === "descricao" ? valor : item.descricao;
    const unidade = item.unidade;

    try {
      const atualizado = await apiFetch(`/itens-evento/${item.id}`, {
        token,
        method: "PUT",
        body: {

          descricao,
          quantidade,
          unidade,
          precoUnitario,
          total,
        },
      });
      onItensChange(itens.map((i) => (i.id === item.id ? { ...i, ...atualizado } : i)));
    } catch (err) {
      setErro(err.message || "Erro ao atualizar item.");
    }
  };

  const salvarDescricao = (item) => {
    const novaDescricao = descricoesEmEdicao[item.id];
    if (novaDescricao === undefined || novaDescricao === item.descricao) return;
    salvarItem(item, "descricao", novaDescricao);
  };

  const removerItem = async (item) => {
    setErro("");
    if (ehAluguelDoEspaco(item)) {
      setErro("Não é possível remover o item 'Aluguel do espaço' do evento.");
      return;
    }
    try {
      await apiFetch(`/itens-evento/${item.id}`, { token, method: "DELETE" });
      onItensChange(itens.filter((i) => i.id !== item.id));
    } catch (err) {
      setErro(err.message || "Erro ao remover item.");
    }
  };

  const adicionarItem = async () => {
    if (!servicoSelecionado) return;
    setErro("");
    const servico = servicoEscolhido;
    if (!servico) return;
    const precoUnitario = Number(servico.precoBase) || 0;
    const quantidadeItem = servico.vaiEscolherQtd ? Math.max(1, Number(quantidade) || 1) : 1;
    const multiplicador = servico.porPessoa ? Math.max(0, qtdConvidados) : quantidadeItem;
    const valorTotal = precoUnitario * multiplicador;
    try {
      const novo = await apiFetch("/itens-evento", {
        token,
        method: "POST",
        body: {
          eventoId,
          servicoId: servico.id,
          fornecedorId: servico.organizacaoId,
          nome: servico.nome,
          descricao: desc,
          quantidade: quantidadeItem,
          unidade: unidadeDoServico(servico),
          precoUnitario: Number(servico.precoBase),
          total: valorTotal,
        },
      });
      onItensChange([...itens, novo]);
      setServicoSelecionado("");
      setDesc("")
      setQuantidade(1);
    } catch (err) {
      setErro(err.message || "Erro ao adicionar item.");
    }
  };

  return (
    <div className="space-y-3">
      {erro && (
        <div className="bg-red-50 text-red-600 text-sm p-2 rounded-lg border border-red-200">{erro}</div>
      )}

      {itens.length === 0 ? (
        <p className="text-sm text-gray-500">Nenhum item cadastrado.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3">Serviço</th>
                <th className="px-4 py-3">Qtd.</th>
                <th className="px-4 py-3">Preço unit.</th>
                <th className="px-4 py-3">Descrição</th>
                <th className="px-4 py-3">Total</th>
                {editable && <th className="px-4 py-3 text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {itens.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{item.nome}</p>
                    {item.unidade?.trim() && (
                      <p className="text-xs text-slate-500">{item.unidade}</p>
                    )}
                  </td>
                 
                  <td className="px-4 py-3">
                    {editable && item.servico?.vaiEscolherQtd ? (
                      <input
                        type="number"
                        min="0"
                        step="1"
                        disabled= {role !=="CLIENTE"}
                        defaultValue={item.quantidade}
                        onChange={(e) => {salvarItem(item, "quantidade", e.target.value)
                        }}
                        className="w-20 rounded-lg border border-gray-300 p-1.5 text-sm"
                      />
                    ) : item.servico && !item.servico.vaiEscolherQtd ? (
                      "—"
                    ) : (
                      item.quantidade
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {editable ? (
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled = {role==="CLIENTE"}
                        defaultValue={item.precoUnitario}
                        onChange={(e) => salvarItem(item, "precoUnitario", e.target.value)}
                        className="w-28 rounded-lg border border-gray-300 p-1.5 text-sm"
                      />
                    ) : (
                      `R$ ${Number(item.precoUnitario).toFixed(2)}`
                    )}
                  </td>
                   <td className="px-4 py-3">
                    {editable ? (
                      <textarea
                        rows={2}
                        value={descricoesEmEdicao[item.id] ?? item.descricao}
                        onChange={(e) =>
                          setDescricoesEmEdicao((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        onBlur={() => salvarDescricao(item)}
                        className="w-40 rounded-lg border border-gray-300 p-1.5 text-sm"
                      />
                    ) : (
                      <p className="font-medium">{item.descricao}</p>
                    )}
                  </td>
                  
                  <td className="px-4 py-3 font-semibold">R$ {Number(item.total).toFixed(2)}</td>
                  {editable && (
                    <td className="px-4 py-3 text-right">
                      {ehAluguelDoEspaco(item) ? (
                        <span className="text-xs text-slate-500">Obrigatório</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => removerItem(item)}
                          className="cursor-pointer px-3 py-1.5 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50"
                        >
                          Remover
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <select
              value={servicoSelecionado}
              onChange={(e) => {
                setServicoSelecionado(e.target.value);
                setQuantidade(1);
              }}
              className="rounded-lg border border-gray-300 p-2 text-sm"
            >
              <option value="">Adicionar serviço...</option>
              {servicosNaoAdicionados.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} — R$ {Number(s.precoBase).toFixed(2)}
                </option>
              ))}

            </select>
            {servicoEscolhido?.vaiEscolherQtd && (
              <>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  className="w-14 rounded-lg border border-gray-300 p-2 text-sm"
                  placeholder="Qtd."
                />
                <span className="text-sm text-slate-500">{servicoEscolhido.unidade}</span>
              </>
            )}
          </div>
          {servicoSelecionado!== ""&&(
              <textarea
              rows={3}
              disabled={!servicoSelecionado}
              value={desc}
              placeholder={
              `Ex: Detalhes do serviço`
              }
              onChange={e=>setDesc(e.target.value)}
            ></textarea>
            )}
          <button
            type="button"
            onClick={adicionarItem}
            disabled={!servicoSelecionado}
            className="cursor-pointer px-3 py-2 text-xs font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 disabled:opacity-50"
          >
            + Adicionar item
          </button>
        </div>
      )}

      <div className="flex items-center justify-end border-t border-slate-200 pt-3">
        <p className="text-base font-bold text-slate-800">Valor dos serviços: R$ {valorTotal.toFixed(2)}</p>
      </div>
    </div>
  );
}
