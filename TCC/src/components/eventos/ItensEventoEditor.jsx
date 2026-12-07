import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "#lib/api.js";
import { EditarOpcoesItemModal } from "./EditarOpcoesItemModal";
import { precoACombinar } from "#lib/preco.js";
import { dadosDoItemDeParcela, descricaoDoAjuste, ehItemDeParcela } from "#lib/eventoFase.js";
const unidadeDoServico = (servico) =>
  servico.porPessoa ? "por pessoa" : servico.vaiEscolherQtd ? servico.unidade || "" : "";

// Descrição do item de uma parcela, uma informação por linha: valor, vencimento e as justificativas.
function linhasDoItemDeParcela(item) {
  const d = dadosDoItemDeParcela(item);
  const linhas = [
    d.valorDe !== undefined && `Valor: R$ ${d.valorDe.toFixed(2)} → R$ ${d.valorPara.toFixed(2)}`,
    d.vencimentoDe && `Vencimento: ${d.vencimentoDe} → ${d.vencimentoPara}`,
    d.justificativaCliente && `Justificativa do cliente: “${d.justificativaCliente}”`,
    d.justificativaOrganizacao && `Justificativa da organização: “${d.justificativaOrganizacao}”`,
  ].filter(Boolean);
  return linhas.length > 0 ? linhas : [descricaoDoAjuste(item)];
}

// O aluguel do espaço é obrigatório: ignora maiúsculas/minúsculas e espaços extras.
const ehAluguelDoEspaco = (item) =>
  [item.nome, item.servico?.nome].some((nome) => nome?.trim().toLowerCase() === "aluguel do espaço");

// modoAditivo: evento já contratado, em que serviços só entram ou saem por aditivo. Os do aditivo pendente
// saem na hora; os já contratados ficam marcados para sair quando o aditivo pendente for confirmado.
// faseDeAditivo: evento contratado, em que preço (administrador) e opções de itens já contratados mudam por aditivo;
// alteracoesPendentes são essas mudanças guardadas no aditivo pendente.
export function ItensEventoEditor({
  eventoId,
  token,
  itens,
  role,
  editable,
  qtdConvidados,
  onItensChange,
  modoAditivo = false,
  aditivos = [],
  aditivoPendenteId = null,
  onItemAtualizado,
  faseDeAditivo = false,
  alteracoesPendentes = [],
  numeroAditivoPendente,
  onAlteracaoAditivo,
}) {
  const [servicosDisponiveis, setServicosDisponiveis] = useState([]);
  const [servicoSelecionado, setServicoSelecionado] = useState("");
  const [erro, setErro] = useState("");
  const [desc, setDesc] = useState("");
  const [quantidade, setQuantidade] = useState(1);
  // Nomes das opções escolhidas para o serviço que está sendo adicionado.
  const [opcoesEscolhidas, setOpcoesEscolhidas] = useState([]);
  const [totalpPessoa, setTotalPPessoa]= useState(0)

  const [descricoesEmEdicao, setDescricoesEmEdicao] = useState({});
  const podeAdicionar = editable || modoAditivo;
  const mostrarAcoes = editable || modoAditivo;
  const numeroDoAditivo = (aditivoId) => aditivos.find((a) => a.id === aditivoId)?.numero;
  const marcadoParaRemocao = (item) => Boolean(item.removidoNoAditivoId);
  const doAditivoPendente = (item) => aditivoPendenteId !== null && item.aditivoId === aditivoPendenteId;
  // O administrador só desfaz o que entrou no aditivo pendente; tirar um serviço já contratado é com o cliente.
  const podeRemover = (item) =>
    !ehAluguelDoEspaco(item) &&
    !ehItemDeParcela(item) &&
    (editable ||
      (modoAditivo && (doAditivoPendente(item) || (role === "CLIENTE" && !marcadoParaRemocao(item)))));
  const alteracaoDe = (item) => alteracoesPendentes.find((a) => a.itemEventoId === item.id);
  const temPrecoNovo = (alteracao) => alteracao?.precoUnitarioNovo !== null && alteracao?.precoUnitarioNovo !== undefined;

  // O administrador muda o preço em qualquer fase; na execução, a mudança entra no aditivo.
  const alterarPreco = async (item, valor) => {
    setErro("");
    try {
      const atualizado = await apiFetch(`/itens-evento/${item.id}/preco`, {
        token,
        method: "PUT",
        body: { precoUnitario: Number(valor) },
      });
      if (faseDeAditivo) onAlteracaoAditivo?.();
      else onItensChange(itens.map((i) => (i.id === atualizado.id ? { ...i, ...atualizado } : i)));
    } catch (err) {
      setErro(err.message || "Erro ao alterar o preço.");
    }
  };

  const podeDesfazerRemocao = (item) =>
    modoAditivo && role === "CLIENTE" && aditivoPendenteId !== null && item.removidoNoAditivoId === aditivoPendenteId;

  useEffect(() => {
    if (!podeAdicionar) return;
    apiFetch("/servicos", { token })
      .then((data) => setServicosDisponiveis(Array.isArray(data) ? data : []))
      .catch(() => setServicosDisponiveis([]));
      
}, [podeAdicionar, token]);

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

  // O cliente edita a descrição no rascunho; o administrador, em qualquer fase. Descrição não muda valores,
  // então só ela é enviada (sem recalcular preço ou total do item).
  // O ajuste de valor de uma parcela nasce da edição da parcela: aqui ele só pode ser retirado do aditivo.
  const podeEditarDescricao = (item) =>
    !marcadoParaRemocao(item) && !ehItemDeParcela(item) && (role === "ADMINISTRADOR" || (editable && role === "CLIENTE"));

  const salvarDescricao = async (item) => {
    const novaDescricao = descricoesEmEdicao[item.id];
    if (novaDescricao === undefined || novaDescricao === item.descricao) return;
    setErro("");
    try {
      const atualizado = await apiFetch(`/itens-evento/${item.id}`, {
        token,
        method: "PUT",
        body: { descricao: novaDescricao },
      });
      onItensChange(itens.map((i) => (i.id === item.id ? { ...i, ...atualizado } : i)));
    } catch (err) {
      setErro(err.message || "Erro ao atualizar a descrição.");
    }
  };

  const removerItem = async (item) => {
    setErro("");
    if (ehAluguelDoEspaco(item)) {
      setErro("Não é possível remover o item 'Aluguel do espaço' do evento.");
      return;
    }
    try {
      const resposta = await apiFetch(`/itens-evento/${item.id}`, { token, method: "DELETE" });
      // Item já contratado não sai na hora: volta marcado para remoção no aditivo pendente.
      onItensChange(
        resposta?.removidoNoAditivoId
          ? itens.map((i) => (i.id === item.id ? { ...i, ...resposta } : i))
          : itens.filter((i) => i.id !== item.id)
      );
    } catch (err) {
      setErro(err.message || "Erro ao remover item.");
    }
  };

  const desfazerRemocao = async (item) => {
    setErro("");
    try {
      const mantido = await apiFetch(`/itens-evento/${item.id}/remocao`, { token, method: "DELETE" });
      onItensChange(itens.map((i) => (i.id === item.id ? { ...i, ...mantido } : i)));
    } catch (err) {
      setErro(err.message || "Erro ao desfazer a remoção do item.");
    }
  };

  const adicionarItem = async () => {
    if (!servicoSelecionado) return;
    setErro("");
    const servico = servicoEscolhido;
    if (!servico) return;
    if ((servico.opcoes?.length ?? 0) > 0 && opcoesEscolhidas.length === 0 && !ehAluguelDoEspaco(servico)) {
      setErro(`Escolha pelo menos uma opção para o serviço "${servico.nome}".`);
      return;
    }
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
          precoUnitario: Number(servico.precoBase) || 0,
          opcoes: opcoesEscolhidas,
          total: valorTotal,
        },
      });
      onItensChange([...itens, novo]);
      setServicoSelecionado("");
      setDesc("")
      setQuantidade(1);
      setOpcoesEscolhidas([]);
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
                <th className="px-4 py-3">Preço</th>
                <th className="px-4 py-3">Descrição</th>
                <th className="px-4 py-3">Total</th>
                {mostrarAcoes && <th className="px-4 py-3 text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {itens.map((item) => {
                const alteracao = alteracaoDe(item);
                const precoMostrado = temPrecoNovo(alteracao) ? alteracao.precoUnitarioNovo : Number(item.precoUnitario);
                // Serviço sem preço: mostra "A combinar" no lugar de R$ 0,00 até o administrador definir o valor.
                const aCombinar = precoACombinar(item) && !temPrecoNovo(alteracao);
                return (
                <tr key={item.id} className={marcadoParaRemocao(item) ? "bg-red-50/40 text-slate-400" : undefined}>
                  <td className="px-4 py-3">
                    <p className={`font-medium ${marcadoParaRemocao(item) ? "line-through" : ""}`}>{item.nome}</p>
                    {item.unidade?.trim() && (
                      <p className="text-xs text-slate-500">{item.unidade}</p>
                    )}
                    {numeroDoAditivo(item.aditivoId) && (
                      <p className="text-xs text-amber-700">Aditivo nº {numeroDoAditivo(item.aditivoId)}</p>
                    )}
                    {item.opcoes?.length > 0 && (
                      <p className="text-xs text-slate-600">Opções: {item.opcoes.map((o) => o.nome).join(", ")}</p>
                    )}
                    {alteracao?.alteraOpcoes && (
                      <p className="text-xs text-amber-700">
                        Opções no aditivo nº {numeroAditivoPendente}: {(alteracao.opcoesNovas ?? []).map((o) => o.nome).join(", ")}
                      </p>
                    )}
                    {item.servico?.opcoes?.length > 0 && ["CLIENTE", "ADMINISTRADOR"].includes(role) && (
                      <EditarOpcoesItemModal
                        item={item}
                        token={token}
                        role={role}
                        viaAditivo={faseDeAditivo && item.aditivoId !== aditivoPendenteId}
                        opcoesPendentes={alteracao?.alteraOpcoes ? alteracao.opcoesNovas ?? [] : null}
                        onAtualizado={(atualizado) =>
                          faseDeAditivo
                            ? onAlteracaoAditivo?.()
                            : onItemAtualizado
                              ? onItemAtualizado(atualizado)
                              : onItensChange(itens.map((i) => (i.id === atualizado.id ? { ...i, ...atualizado } : i)))
                        }
                      />
                    )}
                    {marcadoParaRemocao(item) && (
                      <p className="text-xs text-red-600">Remoção no aditivo nº {numeroDoAditivo(item.removidoNoAditivoId)}</p>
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
                    {role === "ADMINISTRADOR" && !marcadoParaRemocao(item) && !ehItemDeParcela(item) ? (
                      <input
                        key={`${item.id}-${precoMostrado}`}
                        type="number"
                        min="0"
                        step="0.01"
                        defaultValue={aCombinar ? "" : precoMostrado}
                        placeholder={aCombinar ? "A combinar" : undefined}
                        // Salva ao sair do campo: cada mudança de preço gera um aviso ao cliente no WhatsApp
                        // (ou, na execução, uma alteração no aditivo).
                        onBlur={(e) =>
                          e.target.value !== "" &&
                          Number(e.target.value) !== precoMostrado &&
                          alterarPreco(item, e.target.value)
                        }
                        className="w-28 rounded-lg border border-gray-300 p-1.5 text-sm"
                      />
                    ) : aCombinar ? (
                      <span className="whitespace-nowrap text-slate-500">A combinar</span>
                    ) : (
                      `R$ ${Number(item.precoUnitario).toFixed(2)}`
                    )}
                    {temPrecoNovo(alteracao) && (
                      <p className="mt-1 text-xs text-amber-700">
                        No aditivo nº {numeroAditivoPendente}: R$ {Number(item.precoUnitario).toFixed(2)} → R${" "}
                        {Number(alteracao.precoUnitarioNovo).toFixed(2)}
                      </p>
                    )}
                  </td>
                   <td className="px-4 py-3">
                    {podeEditarDescricao(item) ? (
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
                      ehItemDeParcela(item) ? (
                        <div className="space-y-1 font-medium">
                          {linhasDoItemDeParcela(item).map((linha) => (
                            <p key={linha}>{linha}</p>
                          ))}
                        </div>
                      ) : (
                        <p className="font-medium">{descricaoDoAjuste(item)}</p>
                      )
                    )}
                  </td>
                  
                  <td className="px-4 py-3 font-semibold">
                    {aCombinar ? <span className="whitespace-nowrap font-normal text-slate-500">A combinar</span> : `R$ ${Number(item.total).toFixed(2)}`}
                  </td>
                  {mostrarAcoes && (
                    <td className="px-4 py-3 text-right">
                      {ehAluguelDoEspaco(item) ? (
                        <span className="text-xs text-slate-500">Obrigatório</span>
                      ) : podeDesfazerRemocao(item) ? (
                        <button
                          type="button"
                          onClick={() => desfazerRemocao(item)}
                          className="cursor-pointer px-3 py-1.5 text-xs font-medium text-gray-800 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
                        >
                          Desfazer remoção
                        </button>
                      ) : marcadoParaRemocao(item) ? (
                        <span className="text-xs text-red-600">Será removido</span>
                      ) : ehItemDeParcela(item) ? (
                        <span className="text-xs text-slate-500">Pela parcela</span>
                      ) : !podeRemover(item) ? (
                        <span className="text-xs text-slate-500">Contratado</span>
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modoAditivo && (
        <p className="text-xs text-gray-500">
          Incluir ou remover serviços gera um aditivo ao contrato, que precisa ser assinado pelo cliente e confirmado pela organização. Serviços obrigatórios não podem ser removidos.
        </p>
      )}
      {podeAdicionar && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <select
              value={servicoSelecionado}
              onChange={(e) => {
                setServicoSelecionado(e.target.value);
                setQuantidade(1);
                setOpcoesEscolhidas([]);
              }}
              className="rounded-lg border border-gray-300 p-2 text-sm"
            >
              <option value="">Adicionar serviço...</option>
              {servicosNaoAdicionados.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} — {s.precoBase == null ? "preço a combinar" : `R$ ${Number(s.precoBase).toFixed(2)}`}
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
          {servicoEscolhido?.opcoes?.length > 0 && (
            <div className="w-full space-y-1">
              <p className="text-xs font-medium text-slate-600">Escolha as opções de {servicoEscolhido.nome}:</p>
              <div className="flex flex-wrap gap-2">
                {servicoEscolhido.opcoes.map((o) => {
                  const marcada = opcoesEscolhidas.includes(o.nome);
                  return (
                    <label
                      key={o.nome}
                      title={o.descricao || undefined}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border p-1.5 pr-3 text-sm ${
                        marcada ? "border-amber-500 bg-amber-50" : "border-gray-300 bg-white hover:bg-gray-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={marcada}
                        onChange={() =>
                          setOpcoesEscolhidas((prev) =>
                            marcada ? prev.filter((nome) => nome !== o.nome) : [...prev, o.nome]
                          )
                        }
                      />
                      {o.fotoUrl && <img src={o.fotoUrl} alt={o.nome} className="h-8 w-8 rounded object-cover" />}
                      {o.nome}
                    </label>
                  );
                })}
              </div>
            </div>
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
        <p className="text-base font-bold text-slate-800">
          Valor dos serviços: R$ {valorTotal.toFixed(2)}
          {itens.some(precoACombinar) && <span className="font-normal text-slate-500"> + itens a combinar</span>}
        </p>
      </div>
    </div>
  );
}
