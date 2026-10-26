import { useForm } from "react-hook-form";
import { useState, useEffect, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "../components/ui/card";
import { Check } from "lucide-react";
import { criarClienteStorage } from "#lib/supabaseStorage.js";
import { AuthContext } from "#hooks/useAuth.jsx";
import { useParams } from "react-router-dom";
import { lerMensagemErro } from "#lib/api.js";
const url = "http://localhost:3000";
const client = criarClienteStorage();

export function CadastroServico() {
  const { token, decoded } = useContext(AuthContext);
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm();

  const [orgId, setOrgId] = useState(null);
  const [servicos, setServicos] = useState([]);
  const [itensEstoque, setItensEstoque] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [uploading, setUploading] = useState(false);
  const [fotoPreview, setFotoPreview] = useState(null);
  const [fotoRemovida, setFotoRemovida] = useState(false);
  const [editando, setEditando] = useState(null);
  const porPessoa = watch("porPessoa");
  const vaiEscolherQtd = watch("vaiEscolherQtd");
  const temOpcoes = watch("temOpcoes");
  // Opções que o cliente escolhe no serviço; `arquivo` é a foto nova ainda não enviada.
  const [opcoes, setOpcoes] = useState([]);
  // Serviço criado a partir do estoque: a unidade é sempre a do item de estoque.
  const unidadeDoEstoque = editando?.itemEstoque?.[0]?.unidade;

  const [modalAberto, setModalAberto] = useState(false);
  const [itensEstoqueCarregando, setItensEstoqueCarregando] = useState(false);
  const [itensSelecionados, setItensSelecionados] = useState({});
  const [enviandoItens, setEnviandoItens] = useState(false);
  const [buscaServ, setBuscaServ] = useState("")

  const { orgId: orgIdUrl } = useParams();

  useEffect(() => {
   
    setOrgId(decoded.orgId);
    buscarServicos(decoded.orgId);
  }, []);

  const buscarServicos = async (id) => {
    setErro("");
    try {
      const response = await fetch(`${url}/servicos/organizacao/${id}`, {
        headers: { Authorization: token },
      });
      if (!response.ok) throw new Error(await lerMensagemErro(response, "Erro ao buscar serviços"));
      const data = await response.json();
      setServicos(data);
    } catch (error) {
      setErro(error.message);
    } finally {
      setCarregando(false);
    }
  };

  const buscarItensEstoque = async () => {
    setItensEstoqueCarregando(true);
    try {
      const response = await fetch(
        `${url}/itens-estoque/organizacao/${orgId}`,
        { headers: { Authorization: token } }
      );
      if (!response.ok) throw new Error(await lerMensagemErro(response, "Erro ao buscar itens de estoque"));
      const data = await response.json();
      setItensEstoque(data);
    } catch (error) {
      setErro(error.message);
    } finally {
      setItensEstoqueCarregando(false);
    }
  };

  const handleUpload = async (file) => {
    const nomeSeguro = file.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    const caminho = `${Date.now()}-${nomeSeguro}`;

    const { data: uploadData, error: uploadError } = await client.storage
      .from("Servicos")
      .upload(caminho, file);

    if (uploadError) {
      throw new Error(`Erro no upload da foto: ${uploadError.message}`);
    }

    const { data: urlData } = client.storage
      .from("Servicos")
      .getPublicUrl(uploadData.path);
    return urlData.publicUrl;
  };

  const removerFoto = async (fotoUrl) => {
    if (fotoUrl) {
      const urlParts = fotoUrl.split("/storage/v1/object/public/");
      if (urlParts.length < 2) return;
      const caminhoTotal = urlParts[1];
      const barra = caminhoTotal.indexOf("/");
      if (barra < 0) return;
      const bucket = caminhoTotal.substring(0, barra);
      const caminho = caminhoTotal.substring(barra + 1);
      const { error } = await client.storage.from(bucket).remove([caminho]);
      if (error) {
        throw new Error(`Erro ao remover a foto antiga: ${error.message}`);
      }
    }
  };

  const novaOpcao = (opcao = {}) => ({
    chave: `${Date.now()}-${Math.random()}`,
    nome: opcao.nome ?? "",
    descricao: opcao.descricao ?? "",
    fotoUrl: opcao.fotoUrl ?? null,
    arquivo: null,
    preview: opcao.fotoUrl ?? null,
  });

  const atualizarOpcao = (chave, mudancas) =>
    setOpcoes((prev) => prev.map((o) => (o.chave === chave ? { ...o, ...mudancas } : o)));

  const escolherFotoOpcao = (chave, arquivo) => {
    if (!arquivo) return;
    atualizarOpcao(chave, { arquivo, preview: URL.createObjectURL(arquivo) });
  };

  // Sobe as fotos novas e devolve as opções no formato salvo no serviço; vazia se ele não tiver opções.
  const montarOpcoes = async (comOpcoes) => {
    if (!comOpcoes) return [];
    const preenchidas = opcoes.filter((o) => o.nome.trim());
    if (preenchidas.length === 0) {
      throw new Error("Adicione pelo menos uma opção com nome, ou desmarque as opções escolhíveis.");
    }
    return Promise.all(
      preenchidas.map(async (o) => ({
        nome: o.nome.trim(),
        descricao: o.descricao.trim(),
        fotoUrl: o.arquivo ? await handleUpload(o.arquivo) : o.preview ? o.fotoUrl : null,
      }))
    );
  };

  const onSubmit = async (data) => {
    setErro("");
    setSucesso("");
    try {
      setUploading(true);
      const opcoesDoServico = await montarOpcoes(data.temOpcoes);
      if (editando) {
        let fotoUrl = editando.fotoUrl;
        let fotoAntiga = null;

        if (data.foto && data.foto[0]) {
          fotoUrl = await handleUpload(data.foto[0]);
          fotoAntiga = editando.fotoUrl;
        } else if (fotoRemovida) {
          fotoUrl = null;
          fotoAntiga = editando.fotoUrl;
        }

        const response = await fetch(`${url}/servicos/${editando.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: token,
          },
          body: JSON.stringify({
            organizacaoId: orgId,
            nome: data.nome,
            descricao: data.descricao,
            // Preço em branco: serviço "a combinar" (o administrador define o valor do item no evento).
            precoBase: data.precoBase === "" || data.precoBase == null ? null : Number(data.precoBase),
            tipo: data.tipo,
            porPessoa: data.porPessoa || false,
            vaiEscolherQtd: data.vaiEscolherQtd || false,
            unidade: data.vaiEscolherQtd ? data.unidade.trim() : "",
            fotoUrl,
            opcoes: opcoesDoServico,
          }),
        });

        if (!response.ok) {
          throw new Error(await lerMensagemErro(response, "Erro ao editar serviço"));
        }

        if (fotoAntiga) {
          try {
            await removerFoto(fotoAntiga);
          } catch (err) {
            console.error(err);
          }
        }

        setEditando(null);
        setSucesso("Serviço atualizado com sucesso!");
        limparForm();
        buscarServicos(orgId);
      } else {
        let fotoUrl = null;
        if (data.foto && data.foto[0]) {
          fotoUrl = await handleUpload(data.foto[0]);
        }

        const response = await fetch(`${url}/servicos`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: token,
          },
          body: JSON.stringify({
            organizacaoId: orgId,
            nome: data.nome,
            descricao: data.descricao,
            // Preço em branco: serviço "a combinar" (o administrador define o valor do item no evento).
            precoBase: data.precoBase === "" || data.precoBase == null ? null : Number(data.precoBase),
            tipo: data.tipo,
            porPessoa: data.porPessoa || false,
            vaiEscolherQtd: data.vaiEscolherQtd || false,
            unidade: data.vaiEscolherQtd ? data.unidade.trim() : "",
            fotoUrl,
            opcoes: opcoesDoServico,
          }),
        });

        if (!response.ok) {
          throw new Error(await lerMensagemErro(response, "Erro ao cadastrar serviço"));
        }

        setSucesso("Serviço cadastrado com sucesso!");
        limparForm();
        buscarServicos(orgId);
      }
    } catch (error) {
      setErro(error.message);
    } finally {
      setUploading(false);
    }
  };

  const handleFotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFotoPreview(URL.createObjectURL(file));
      setFotoRemovida(false);
    } else {
      setFotoPreview(null);
    }
  };

  const handleRemoverFoto = () => {
    setFotoPreview(null);
    setFotoRemovida(true);
    setValue("foto", null);
    const input = document.getElementById("foto");
    if (input) input.value = "";
  };

  const limparForm = () => {
    reset({
      nome: "",
      descricao: "",
      precoBase: "",
      tipo: "",
      foto: null,
      porPessoa: false,
      vaiEscolherQtd: false,
      temOpcoes: false,
      unidade: "",
    });
    setOpcoes([]);
    setFotoPreview(null);
    setFotoRemovida(false);
  };

  const iniciarEdicao = (serv) => {
    setEditando(serv);
    reset({
      nome: serv.nome,
      descricao: serv.descricao || "",
      precoBase: serv.precoBase == null ? "" : String(serv.precoBase),
      tipo: serv.tipo,
      porPessoa: serv.porPessoa,
      vaiEscolherQtd: serv.vaiEscolherQtd,
      temOpcoes: (serv.opcoes?.length ?? 0) > 0,
      unidade: serv.unidade || "",
      foto: null,
    });
    setOpcoes((serv.opcoes ?? []).map((o) => novaOpcao(o)));
    setFotoPreview(serv.fotoUrl || null);
    setFotoRemovida(false);
    setErro("");
    setSucesso("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelarEdicao = () => {
    setEditando(null);
    limparForm();
    setErro("");
    setSucesso("");
  };

  const excluirServico = async (id) => {
    if (!window.confirm("Tem certeza que deseja excluir este serviço?")) return;
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/servicos/${id}`, {
        method: "DELETE",
        headers: { Authorization: token },
      });
      if (!response.ok) {
        throw new Error(await lerMensagemErro(response, "Erro ao excluir serviço"));
      }
      setSucesso("Serviço excluído com sucesso!");
      buscarServicos(orgId);
      limparForm();
      setEditando(null);
    } catch (error) {
      setErro(error.message);
    }
  };

  const abrirModalEstoque = () => {
    setModalAberto(true);
    setItensSelecionados({});
    buscarItensEstoque();
  };

  const toggleItem = (item) => {
    setItensSelecionados((prev) => {
      if (prev[item.id]) {
        const copia = { ...prev };
        delete copia[item.id];
        return copia;
      }
      return {
        ...prev,
        [item.id]: {
          item,
          precoBase: item.precoBase,
          descricao: item.descricao,
          vaiEscolherQtd: false,
        },
      };
    });
  };

  const toggleTodos = () => {
    const todosIds = itensEstoque.map((i) => i.id);
    const todosSelecionados = todosIds.every((id) => itensSelecionados[id]);
    setItensSelecionados(
      todosSelecionados
        ? {}
        : Object.fromEntries(
            itensEstoque.map((item) => [
              item.id,
              itensSelecionados[item.id] ?? {
                item,
                precoBase: item.precoBase,
                descricao: item.descricao,
                vaiEscolherQtd: false,
              },
            ])
          )
    );
  };

  const atualizarCampo = (itemId, campo, valor) => {
    setItensSelecionados((prev) => ({
      ...prev,
      [itemId]: {...prev[itemId], [campo]:valor},
    }));
  };



  async function downloadProdtoServ(item) {
    if (!item.fotoUrl) return null;
    const urlParts = item.fotoUrl.split('/storage/v1/object/public/');
    if(urlParts.length>=2){
      const caminhoTotal = urlParts[1];
      const barra = caminhoTotal.indexOf('/');
      const bucket = caminhoTotal.substring(0, barra);
      const caminho = caminhoTotal.substring(barra + 1);
      console.log(`[DEBUG] Bucket: ${bucket}, Caminho: ${caminho}`);


      const { data:download, error: downloadError} = await client.storage.from(bucket).download(caminho);
      if (downloadError) {
        console.error('Erro ao baixar:', downloadError.message);
        return;
    }
    const { data, error: uploadError } = await client
    .storage
    .from("Servicos")
    .upload(caminho,download, {
      upsert: true
    });
    
    if (uploadError) {
    console.error('Erro ao clonar:', uploadError.message);
    return;
  }
  console.log('Arquivo duplicado com sucesso!', data);
  const { data: urlData } = client.storage
      .from("Servicos")
      .getPublicUrl(caminho);
    return urlData.publicUrl;
  
    }
  }  

  const enviarItensEstoque = async () => {
    let itensParaEnviar;
    try {
      let itensFiltrados = itensEstoque
        .filter((item) => itensSelecionados[item.id]);

        itensParaEnviar = await Promise.all(itensFiltrados.map(async (item) => {
          const valores = itensSelecionados[item.id];
          const fotoUrl = await downloadProdtoServ(item);
          const preco = Number(valores.precoBase);
          const descricoes = valores.descricao;
          console.log(item);
          if (!preco || preco <= 0) {
            throw new Error(
              `Informe um preço válido para o item "${item.nome}"`
            );
          }
          return {
            organizacaoId: item.organizacaoId,
            nome: item.nome,
            descricao: descricoes?.trim() || `${item.nome} - ${item.categoria}`,
            precoBase: preco,
            tipo: item.categoria,
            porPessoa: false,
            vaiEscolherQtd: valores.vaiEscolherQtd,
            unidade: valores.vaiEscolherQtd ? item.unidade : "",
            fotoUrl: fotoUrl,
            itemEstoqueId: item.id,
          };
        }));
    } catch (error) {
      setErro(error.message);
      return;
    }

    if (itensParaEnviar.length === 0) {
      setErro("Selecione pelo menos um item do estoque");
      return;
    }

    setEnviandoItens(true);
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/servicos/many`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token,
        },
        body: JSON.stringify(itensParaEnviar),
      });

      if (!response.ok) {
        throw new Error(await lerMensagemErro(response, "Erro ao cadastrar itens como serviço"));
      }

      setSucesso(
        `${itensParaEnviar.length} item(ns) cadastrado(s) como serviço(is) com sucesso!`
      );
      setModalAberto(false);
      buscarServicos(orgId);
    } catch (error) {
      setErro(error.message);
    } finally {
      setEnviandoItens(false);
    }
  };

  const servicosFiltrados = useMemo(()=>{
    const termo = buscaServ.trim().toLowerCase();
    if(!termo) return servicos;
    return servicos.filter((obj)=> Object.values(obj).some(
      (valor)=>String(valor).toLowerCase().includes(termo)))
  },[buscaServ,servicos])

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-800">
            Cadastro de Serviços
          </h1>
          <button type="button" className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-800 border border-slate-800 rounded-lg hover:bg-slate-700 transition-colors"
            onClick={abrirModalEstoque}
          >
            Vender itens do estoque como serviço
          </button>
        </div>

        {erro && (
          <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
            {erro}
          </div>
        )}
        {sucesso && (
          <div className="bg-green-50 text-green-600 text-sm p-3 rounded-lg border border-green-200">
            {sucesso}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">
              {editando ? "Editar Serviço" : "Novo Serviço"}
            </CardTitle>
            <CardDescription>
              {editando
                ? "Altere os campos e salve as alterações do serviço"
                : "Preencha os campos para cadastrar um novo serviço"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
              encType="multipart/form-data"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="nome" className="text-sm font-medium">
                    Nome do Serviço
                  </label>
                  <input
                    id="nome"
                    type="text"
                    placeholder="Nome do serviço"
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...register("nome", {
                      required: "Nome é obrigatório",
                    })}
                  />
                  {errors.nome && (
                    <span className="text-red-500 text-xs">
                      {errors.nome.message}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="precoBase" className="text-sm font-medium">
                    Preço (R$) <span className="font-normal text-slate-500">— opcional</span>
                  </label>
                  <input
                    id="precoBase"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Em branco: preço a combinar"
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...register("precoBase", {
                      min: { value: 0, message: "Valor mínimo é 0" },
                    })}
                  />
                  {errors.precoBase && (
                    <span className="text-red-500 text-xs">
                      {errors.precoBase.message}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="tipo" className="text-sm font-medium">
                    Tipo
                  </label>
                  <input
                    id="tipo"
                    type="text"
                    placeholder="Ex: Decoração, Bebida, Alimentação..."
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...register("tipo", {
                      required: "Tipo é obrigatório",
                    })}
                  />
                  {errors.tipo && (
                    <span className="text-red-500 text-xs">
                      {errors.tipo.message}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="descricao" className="text-sm font-medium">
                    Descrição
                  </label>
                  <input
                    id="descricao"
                    type="text"
                    placeholder="Descrição do serviço"
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...register("descricao")}
                  />
                </div>

                <div className="sm:col-span-2 space-y-4">
                  <div className="flex flex-col sm:flex-row flex-wrap gap-4 sm:items-end">
                    <div className="shrink-0">
                      <input
                        id="porPessoa"
                        type="checkbox"
                        className="sr-only peer"
                        {...register("porPessoa", {
                          onChange: (e) => {
                            if (e.target.checked) setValue("vaiEscolherQtd", false);
                          },
                        })}
                      />
                      <label
                        htmlFor="porPessoa"
                        className={`flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg border-2 px-1 text-sm font-medium cursor-pointer select-none transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-amber-500 ${
                          porPessoa
                            ? "border-amber-500 bg-amber-50 text-amber-700"
                            : "border-gray-300 text-gray-700 hover:border-gray-400"
                        }`}
                      >
                        Clique se o preço for por pessoa
                        <Check
                          className={`h-4 w-4 transition-opacity ${
                            porPessoa ? "opacity-100" : "opacity-0"
                          }`}
                        />
                      </label>
                    </div>

                    <div className="shrink-0">
                      <input
                        id="vaiEscolherQtd"
                        type="checkbox"
                        className="sr-only peer"
                        {...register("vaiEscolherQtd", {
                          onChange: (e) => {
                            if (!e.target.checked) return;
                            setValue("porPessoa", false);
                            if (unidadeDoEstoque) setValue("unidade", unidadeDoEstoque);
                          },
                        })}
                      />
                      <label
                        htmlFor="vaiEscolherQtd"
                        className={`flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg border-2 px-1 text-sm font-medium cursor-pointer select-none transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-amber-500 ${
                          vaiEscolherQtd
                            ? "border-amber-500 bg-amber-50 text-amber-700"
                            : "border-gray-300 text-gray-700 hover:border-gray-400"
                        }`}
                      >
                        Clique se o cliente escolhe a quantidade
                        <Check
                          className={`h-4 w-4 transition-opacity ${
                            vaiEscolherQtd ? "opacity-100" : "opacity-0"
                          }`}
                        />
                      </label>
                    </div>

                    <div className="shrink-0">
                      <input
                        id="temOpcoes"
                        type="checkbox"
                        className="sr-only peer"
                        {...register("temOpcoes", {
                          onChange: (e) => {
                            if (e.target.checked && opcoes.length === 0) setOpcoes([novaOpcao()]);
                          },
                        })}
                      />
                      <label
                        htmlFor="temOpcoes"
                        className={`flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg border-2 px-1 text-sm font-medium cursor-pointer select-none transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-amber-500 ${
                          temOpcoes
                            ? "border-amber-500 bg-amber-50 text-amber-700"
                            : "border-gray-300 text-gray-700 hover:border-gray-400"
                        }`}
                      >
                        Clique se o cliente escolhe entre opções
                        <Check
                          className={`h-4 w-4 transition-opacity ${
                            temOpcoes ? "opacity-100" : "opacity-0"
                          }`}
                        />
                      </label>
                    </div>

                    {vaiEscolherQtd && (
                      <div className="space-y-2 sm:w-44 shrink-0">
                        <label htmlFor="unidade" className="text-sm font-medium">
                          Unidade
                        </label>
                        <input
                          id="unidade"
                          type="text"
                          autoFocus={!unidadeDoEstoque}
                          readOnly={!!unidadeDoEstoque}
                          title={unidadeDoEstoque ? "Unidade definida pelo item de estoque" : undefined}
                          placeholder="Ex: un, kg, garrafas"
                          className="w-full h-12 rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none read-only:bg-gray-100 read-only:text-gray-500"
                          {...register("unidade", {
                            validate: (valor) =>
                              !vaiEscolherQtd || !!valor?.trim() || "Unidade é obrigatória",
                          })}
                        />
                      </div>
                    )}
                  </div>

                  {vaiEscolherQtd && errors.unidade && (
                    <span className="text-red-500 text-xs">
                      {errors.unidade.message}
                    </span>
                  )}

                  {temOpcoes && (
                    <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/40 p-4">
                      <div>
                        <p className="text-sm font-medium">Opções do serviço</p>
                        <p className="text-xs text-gray-500">
                          O cliente escolhe entre estas opções ao contratar o serviço; as escolhidas aparecem no
                          contrato como uma checklist.
                        </p>
                      </div>
                      {opcoes.map((o, i) => (
                        <div
                          key={o.chave}
                          className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start rounded-lg border border-gray-200 bg-white p-3"
                        >
                          {/* Nome e descrição empilhados à esquerda; foto e ações numa coluna estreita à direita. */}
                          <div className="flex flex-col gap-2">
                            <input
                              type="text"
                              placeholder={`Nome da opção ${i + 1}`}
                              value={o.nome}
                              onChange={(e) => atualizarOpcao(o.chave, { nome: e.target.value })}
                              className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                            />
                            <textarea
                              rows={2}
                              placeholder="Descrição da opção"
                              value={o.descricao}
                              onChange={(e) => atualizarOpcao(o.chave, { descricao: e.target.value })}
                              className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                            />
                          </div>
                          <div className="flex flex-col items-center gap-1">
                            {o.preview ? (
                              <img
                                src={o.preview}
                                alt={o.nome || `Opção ${i + 1}`}
                                className="h-14 w-14 rounded-lg object-cover border border-gray-200"
                              />
                            ) : (
                              <div className="h-14 w-14 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 text-xs">
                                S/F
                              </div>
                            )}
                            {/* "!" vence o estilo global de label (texto grande) do CriarEventos.css. */}
                            <label className="cursor-pointer text-xs! font-normal! text-amber-700! underline">
                              {o.preview ? "Trocar foto" : "Adicionar foto"}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => escolherFotoOpcao(o.chave, e.target.files?.[0])}
                              />
                            </label>
                            {o.preview && (
                              <button
                                type="button"
                                onClick={() => atualizarOpcao(o.chave, { arquivo: null, preview: null })}
                                className="cursor-pointer text-xs text-red-600"
                              >
                                Remover foto
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setOpcoes((prev) => prev.filter((x) => x.chave !== o.chave))}
                              className="cursor-pointer px-2 py-0.5 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50"
                            >
                              Remover opção
                            </button>
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => setOpcoes((prev) => [...prev, novaOpcao()])}
                        className="cursor-pointer px-3 py-2 text-xs font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100"
                      >
                        + Adicionar opção
                      </button>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label htmlFor="foto" className="text-sm font-medium">
                      Foto do Serviço
                    </label>
                    <input
                      id="foto"
                      type="file"
                      accept="image/*"
                      className="w-full h-12 rounded-lg border border-gray-300 p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-gray-200 file:text-gray-900 file:font-medium file:text-sm hover:file:bg-gray-300 transition-colors"
                      {...register("foto")}
                      onChange={(e) => {
                        handleFotoChange(e);
                        register("foto").onChange(e);
                      }}
                    />
                  </div>

                  {fotoPreview && (
                    <div className="flex flex-col items-center gap-2">
                      <img
                        src={fotoPreview}
                        alt="Preview"
                        className="max-w-xl h-auto object-cover rounded-lg border border-gray-200"
                      />
                      <button
                        type="button"
                        onClick={handleRemoverFoto}
                        className="cursor-pointer px-4 py-2 text-sm font-medium text-red-600 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        Remover foto
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-center gap-2">
                <button className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 mt-5 px-8 py-6 text-xl font-semibold text-amber-700 bg-amber-100 border border-black rounded-lg hover:bg-orange-300 transition-colors"
                  type="submit"
                  disabled={uploading}
                >
                  {uploading
                    ? "Salvando..."
                    : editando
                    ? "Salvar Alterações"
                    : "Cadastrar Serviço"}
                </button>
                {editando && (
                  <button className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
                    type="button"
                    onClick={cancelarEdicao}
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Serviços Cadastrados</CardTitle>
            <CardDescription>
              Todos os serviços cadastrados na sua organização
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <input
             type="text"
             placeholder="Buscar por um serviço"
             value={buscaServ}
             onChange={(e)=>setBuscaServ(e.target.value)}
             className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
            {carregando ? (
              <p className="text-sm text-gray-500">Carregando serviços...</p>
            ) : servicos.length === 0 ? (
              <p className="text-sm text-gray-500">
                Nenhum serviço cadastrado.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">Foto</th>
                      <th className="px-4 py-3">Nome</th>
                      <th className="px-4 py-3">Descrição</th>
                      <th className="px-4 py-3">Preço</th>
                      <th className="px-4 py-3">Por Pessoa</th>
                      <th className="px-4 py-3">Quantidade</th>
                      <th className="px-4 py-3">Opções</th>
                      <th className="px-4 py-3">Tipo</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {servicosFiltrados.map((serv) => (
                      <tr key={serv.id}>
                        <td className="px-4 py-3">
                          {serv.fotoUrl ? (
                            <img
                              src={serv.fotoUrl}
                              alt={serv.nome}
                              className="h-10 w-10 rounded-lg object-cover border border-gray-200"
                            />
                          ) : (
                            <div className="h-10 w-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 text-xs">
                              S/F
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-medium">{serv.nome}</td>
                        <td className="px-4 py-3 text-slate-500">
                          {serv.descricao || "-"}
                        </td>
                        <td className="px-4 py-3">
                          {serv.precoBase == null ? "A combinar" : `R$ ${Number(serv.precoBase).toFixed(2)}`}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                              serv.porPessoa
                                ? "bg-amber-50 text-amber-700"
                                : "bg-gray-50 text-gray-600"
                            }`}
                          >
                            {serv.porPessoa ? "Sim" : "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {serv.vaiEscolherQtd ? `Escolhida (${serv.unidade})` : "—"}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {serv.opcoes?.length
                            ? `${serv.opcoes.length} ${serv.opcoes.length === 1 ? "opção" : "opções"}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {serv.tipo}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button type="button" className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-7 gap-1 px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
                              onClick={() => iniciarEdicao(serv)}
                            >
                              Editar
                            </button>
                            <button type="button" className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:ring-3 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 h-7 gap-1 px-4 py-2 text-sm font-medium text-red-600 bg-white border rounded-lg hover:bg-gray-100 transition-colors"
                              onClick={() => excluirServico(serv.id)}
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {modalAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setModalAberto(false)}
          />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[80vh] flex flex-col mx-4">
            <div className="flex items-center justify-between p-6 border-b">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Vender itens do estoque como serviço
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  Selecione os itens e defina o preço para cada um
                </p>
              </div>
              <button
                onClick={() => setModalAberto(false)}
                className="cursor-pointer text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                ×
              </button>
            </div>

            <div className="flex-1 overflow-auto p-6">
              {itensEstoqueCarregando ? (
                <p className="text-sm text-gray-500">
                  Carregando itens de estoque...
                </p>
              ) : itensEstoque.length === 0 ? (
                <p className="text-sm text-gray-500">
                  Nenhum item encontrado no estoque.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-600">
                        <th className="px-4 py-3 w-10">
                          <input
                            type="checkbox"
                            checked={
                              itensEstoque.length > 0 &&
                              itensEstoque.every((i) => itensSelecionados[i.id])
                            }
                            onChange={toggleTodos}
                            className="h-4 w-4 rounded border-gray-300"
                          />
                        </th>
                        <th className="px-4 py-3">Foto</th>
                        <th className="px-4 py-3">Nome</th>
                        <th className="px-4 py-3">Categoria</th>
                        <th className="px-4 py-3">Disponível</th>
                        <th className="px-4 py-3">Descrição</th>
                        <th className="px-4 py-3">Preço (R$)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                      {itensEstoque.map((item) =>{
                      const sel = itensSelecionados[item.id];
                      return (
                        
                        <tr
                          key={item.id}
                          className={`cursor-pointer transition-colors ${
                            sel
                              ? "bg-amber-50"
                              : "hover:bg-gray-50"
                          }`}
                          onClick={() => toggleItem(item)}
                        >
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={!!sel}
                              onChange={() => toggleItem(item)}
                              onClick={(e) => e.stopPropagation()}
                              className="h-4 w-4 rounded border-gray-300"
                            />
                          </td>
                          <td className="px-4 py-3">
                            {item.fotoUrl ? (
                              <img
                                src={item.fotoUrl}
                                alt={item.nome}
                                className="h-10 w-10 rounded-lg object-cover border border-gray-200"
                              />
                            ) : (
                              <div className="h-10 w-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 text-xs">
                                S/F
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-medium">{item.nome}</td>
                          <td className="px-4 py-3 text-slate-500">
                            {item.categoria}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                                item.quantidadeDisponivel > 0
                                  ? "bg-green-50 text-green-700"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {item.quantidadeDisponivel} {item.unidade}
                            </span>
                          </td>

                          <td className="px-4 py-3">
                            <textarea
                              rows={2}
                              placeholder={`${item.nome} - ${item.categoria}`}
                              value={sel?.descricao ?? ""}
                              onChange={(e) => {
                                e.stopPropagation();
                                atualizarCampo(item.id,"descricao", e.target.value);
                              }}
                              onClick={(e) => e.stopPropagation()}
                              disabled={!sel}
                              className="w-48 rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-400 resize-none"
                            />
                          </td>



                          <td className="px-4 py-3">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              value={sel?.precoBase}
                              onChange={(e) => {
                                e.stopPropagation();
                                atualizarCampo(item.id,"precoBase", e.target.value);
                                console.log(sel.precoBase);
                              }}
                              onClick={(e) => e.stopPropagation()}
                              disabled={!sel}
                              className="w-24 rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-400"
                            />
                          </td>
                        </tr>
                      )})}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 p-6 border-t">
              <button type="button" className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
                onClick={() => setModalAberto(false)}
              >
                Cancelar
              </button>
              <button type="button" className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none h-8 gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-800 border border-slate-800 rounded-lg hover:bg-slate-700 transition-colors disabled:opacity-50"
                onClick={enviarItensEstoque}
                disabled={
                  enviandoItens ||
                  !Object.values(itensSelecionados).some(Boolean)
                }
              >
                {enviandoItens
                  ? "Cadastrando..."
                  : `Cadastrar ${
                      Object.values(itensSelecionados).filter(Boolean).length ||
                      ""
                    } item(ns) como serviço(is)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}