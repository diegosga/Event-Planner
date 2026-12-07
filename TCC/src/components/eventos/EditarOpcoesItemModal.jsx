import { useState } from "react";
import { apiFetch } from "#lib/api.js";
import { criarClienteStorage } from "#lib/supabaseStorage.js";

const storage = criarClienteStorage();

// Mesmo bucket público das fotos de serviço.
async function enviarFotoDeOpcao(arquivo) {
  const nomeSeguro = arquivo.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
  const { data, error } = await storage.storage.from("Servicos").upload(`opcoes/${Date.now()}-${nomeSeguro}`, arquivo);
  if (error) throw new Error(`Erro no upload da foto: ${error.message}`);
  return storage.storage.from("Servicos").getPublicUrl(data.path).data.publicUrl;
}

// Foto à esquerda da opção; para o administrador, nas opções pedidas, vira um botão de adicionar/trocar foto.
function FotoDaOpcao({ opcao, podeTrocar, disabled, onEscolher }) {
  const imagem = opcao.fotoUrl ? (
    <img src={opcao.fotoUrl} alt={opcao.nome} className="h-12 w-12 rounded-md object-cover" />
  ) : (
    <span className="flex h-12 w-12 items-center justify-center rounded-md bg-gray-100 text-[10px] text-gray-400">
      {podeTrocar ? "+ Foto" : "S/F"}
    </span>
  );
  if (!podeTrocar) return <span className="shrink-0">{imagem}</span>;
  return (
    <label
      title={opcao.fotoUrl ? "Trocar foto" : "Adicionar foto"}
      className={`flex shrink-0 flex-col items-center gap-0.5 ${disabled ? "cursor-wait opacity-60" : "cursor-pointer"}`}
    >
      {imagem}
      <span className="text-[10px] text-amber-700 underline">{opcao.fotoUrl ? "Trocar foto" : "Adicionar foto"}</span>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          const arquivo = e.target.files?.[0];
          e.target.value = "";
          if (arquivo) onEscolher(arquivo);
        }}
      />
    </label>
  );
}

const mesmoNome = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Opções que o item aceita: as do serviço mais as pedidas pelo cliente e aprovadas.
function catalogoDoItem(item) {
  const aprovadas = (item.opcoesSolicitadas ?? [])
    .filter((s) => s.status === "APROVADA")
    .map((s) => ({ nome: s.nome, descricao: s.descricao, fotoUrl: s.fotoUrl ?? null, pedida: true }));
  const doServico = item.servico?.opcoes ?? [];
  return [...doServico, ...aprovadas.filter((a) => !doServico.some((o) => mesmoNome(o.nome, a.nome)))];
}

// Botão "Editar opções" de um item cujo serviço tem opções: o cliente marca/desmarca opções e pede
// opções que não existem; o administrador também altera as escolhidas e aprova ou recusa os pedidos.
// viaAditivo: evento contratado, em que a mudança nas opções entra num aditivo; opcoesPendentes são as já guardadas nele.
export function EditarOpcoesItemModal({ item, token, role, onAtualizado, viaAditivo = false, opcoesPendentes = null }) {
  const [aberto, setAberto] = useState(false);
  const [escolhidas, setEscolhidas] = useState([]);
  const [novaOpcao, setNovaOpcao] = useState({ nome: "", descricao: "" });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const ehCliente = role === "CLIENTE";
  const ehAdministrador = role === "ADMINISTRADOR";
  const catalogo = catalogoDoItem(item);
  // No aluguel do espaço as opções são opcionais: dá para salvar sem nenhuma marcada.
  const opcoesOpcionais = [item.nome, item.servico?.nome].some(
    (nome) => nome?.trim().toLowerCase() === "aluguel do espaço"
  );
  const pendentes = (item.opcoesSolicitadas ?? []).filter((s) => s.status === "PENDENTE");
  const nomesAtuais = (opcoesPendentes ?? item.opcoes ?? []).map((o) => o.nome);
  const alterou =
    escolhidas.length !== nomesAtuais.length || escolhidas.some((n) => !nomesAtuais.some((a) => mesmoNome(a, n)));

  const abrir = () => {
    setEscolhidas(nomesAtuais);
    setNovaOpcao({ nome: "", descricao: "" });
    setErro("");
    setAberto(true);
  };

  const fechar = () => {
    if (enviando) return;
    setAberto(false);
  };

  const executar = async (requisicao) => {
    setErro("");
    setEnviando(true);
    try {
      const atualizado = await requisicao();
      onAtualizado?.(atualizado);
      return atualizado;
    } catch (err) {
      setErro(err.message || "Erro ao atualizar as opções.");
      return null;
    } finally {
      setEnviando(false);
    }
  };

  const alternar = (nome) =>
    setEscolhidas((prev) => (prev.some((n) => mesmoNome(n, nome)) ? prev.filter((n) => !mesmoNome(n, nome)) : [...prev, nome]));

  const salvarEscolhidas = async () => {
    if (escolhidas.length === 0 && !opcoesOpcionais) {
      setErro("Escolha pelo menos uma opção.");
      return;
    }
    const ok = await executar(() =>
      apiFetch(`/itens-evento/${item.id}/opcoes`, { token, method: "PUT", body: { opcoes: escolhidas } })
    );
    if (ok) setAberto(false);
  };

  const solicitar = async (e) => {
    e.preventDefault();
    const ok = await executar(() =>
      apiFetch(`/itens-evento/${item.id}/solicitacoes-opcao`, { token, method: "POST", body: novaOpcao })
    );
    if (ok) setNovaOpcao({ nome: "", descricao: "" });
  };

  const rotaDoPedido = (nome) => `/itens-evento/${item.id}/solicitacoes-opcao/${encodeURIComponent(nome)}`;
  const aprovar = async (nome) => {
    const atualizado = await executar(() => apiFetch(`${rotaDoPedido(nome)}/aprovar`, { token, method: "POST" }));
    if (!atualizado) return;
    // Pelo aditivo, a opção aprovada entra nas escolhidas do aditivo, não nas do item.
    setEscolhidas((prev) =>
      viaAditivo
        ? prev.some((n) => mesmoNome(n, nome))
          ? prev
          : [...prev, nome]
        : (atualizado.opcoes ?? []).map((o) => o.nome)
    );
  };
  const removerPedido = (nome) => executar(() => apiFetch(rotaDoPedido(nome), { token, method: "DELETE" }));
  const trocarFoto = (nome, arquivo) =>
    executar(async () => {
      const fotoUrl = await enviarFotoDeOpcao(arquivo);
      return apiFetch(`${rotaDoPedido(nome)}/foto`, { token, method: "PUT", body: { fotoUrl } });
    });

  const inputCls =
    "w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none";

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="cursor-pointer mt-1 inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
      >
        Editar opções
        {pendentes.length > 0 && (
          <span className="rounded-full bg-amber-600 px-1.5 text-[10px] text-white">{pendentes.length}</span>
        )}
      </button>

      {aberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={fechar}>
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4 text-left whitespace-normal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Opções de {item.nome}</h3>
              <button
                type="button"
                onClick={fechar}
                className="cursor-pointer text-slate-400 hover:text-slate-600"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            {erro && <div className="bg-red-50 text-red-600 text-xs p-2 rounded border border-red-200">{erro}</div>}
            {viaAditivo && (
              <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded p-2">
                Com o evento contratado, as mudanças nas opções entram num aditivo ao contrato e só valem depois que ele
                for assinado e confirmado.
              </p>
            )}

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700">Opções escolhidas</p>
              {catalogo.map((o) => {
                const marcada = escolhidas.some((n) => mesmoNome(n, o.nome));
                return (
                  <div
                    key={o.nome}
                    className={`flex items-start gap-3 rounded-lg border p-2 ${
                      marcada ? "border-amber-500 bg-amber-50" : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <FotoDaOpcao
                      opcao={o}
                      podeTrocar={ehAdministrador && o.pedida}
                      disabled={enviando}
                      onEscolher={(arquivo) => trocarFoto(o.nome, arquivo)}
                    />
                    {/* "!" vence o estilo global de label/input do CriarEventos.css, que esticava a checkbox. */}
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 self-stretch text-sm! font-normal!">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-800">{o.nome}</span>
                        {o.descricao && <span className="block text-xs text-slate-500 whitespace-pre-line">{o.descricao}</span>}
                        {o.pedida && <span className="block text-[11px] text-amber-700">Pedida e aprovada</span>}
                      </span>
                      <input
                        type="checkbox"
                        className="m-0! mr-4! h-5! w-5! p-0! shrink-0 cursor-pointer accent-amber-600"
                        checked={marcada}
                        disabled={enviando}
                        onChange={() => alternar(o.nome)}
                      />
                    </label>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={salvarEscolhidas}
                disabled={enviando || !alterou}
                className="cursor-pointer w-full bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-amber-700 text-white text-sm font-semibold rounded py-2 transition-colors"
              >
                {enviando ? "Salvando..." : "Salvar opções"}
              </button>
            </div>

            {(pendentes.length > 0 || ehCliente) && (
              <div className="space-y-2 border-t border-slate-200 pt-4">
                <p className="text-sm font-medium text-slate-700">Opções solicitadas</p>
                {pendentes.length === 0 && (
                  <p className="text-xs text-slate-500">Nenhuma opção aguardando aprovação.</p>
                )}
                {pendentes.map((s) => (
                  <div key={s.nome} className="flex items-start gap-3 rounded-lg border border-slate-200 p-2">
                    <FotoDaOpcao
                      opcao={s}
                      podeTrocar={ehAdministrador}
                      disabled={enviando}
                      onEscolher={(arquivo) => trocarFoto(s.nome, arquivo)}
                    />
                    <span className="flex-1">
                      <span className="block text-sm font-medium text-slate-800">{s.nome}</span>
                      {s.descricao && <span className="block text-xs text-slate-500 whitespace-pre-line">{s.descricao}</span>}
                      <span className="block text-[11px] text-amber-700">
                        Aguardando aprovação{s.solicitadaEm ? ` · pedida em ${s.solicitadaEm}` : ""}
                      </span>
                    </span>
                    {ehAdministrador && (
                      <button
                        type="button"
                        disabled={enviando}
                        onClick={() => aprovar(s.nome)}
                        className="cursor-pointer px-2 py-1 text-xs font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-50"
                      >
                        Aprovar
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={enviando}
                      onClick={() => removerPedido(s.nome)}
                      className="cursor-pointer px-2 py-1 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50"
                    >
                      {ehAdministrador ? "Recusar" : "Cancelar pedido"}
                    </button>
                  </div>
                ))}

                {ehCliente && (
                  <form onSubmit={solicitar} className="space-y-2 rounded-lg bg-slate-50 p-3">
                    <p className="text-xs text-slate-600">
                      Não encontrou o que queria? Peça uma opção nova; a organização aprova ou recusa.
                    </p>
                    <input
                      type="text"
                      placeholder="Nome da opção"
                      value={novaOpcao.nome}
                      onChange={(e) => setNovaOpcao((n) => ({ ...n, nome: e.target.value }))}
                      className={inputCls}
                      maxLength={100}
                      required
                    />
                    <textarea
                      rows={2}
                      placeholder="Descreva a opção (opcional)"
                      value={novaOpcao.descricao}
                      onChange={(e) => setNovaOpcao((n) => ({ ...n, descricao: e.target.value }))}
                      className={inputCls}
                    />
                    <button
                      type="submit"
                      disabled={enviando || novaOpcao.nome.trim().length < 2}
                      className="cursor-pointer w-full text-sm font-medium border border-slate-400 rounded-lg py-2 bg-white hover:bg-amber-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Solicitar opção
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
