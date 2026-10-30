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
import { criarClienteStorage } from "#lib/supabaseStorage.js";
import { AuthContext } from "#hooks/useAuth.jsx";
import { useParams } from "react-router-dom";
import { lerMensagemErro } from "#lib/api.js";

const url = "http://localhost:3000";


const client = criarClienteStorage();




export function RegistroEstoque() {
  
  const { token,decoded} = useContext(AuthContext);
  
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm();

  const [orgId, setOrgId] = useState(null);
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [uploading, setUploading] = useState(false);
  const [fotoPreview, setFotoPreview] = useState(null);
  const [fotoRemovida, setFotoRemovida] = useState(false);
  const [editando, setEditando] = useState(null);
  const [movimentacoes, setMovimentacoes] = useState([]);
  const [carregandoMovimentacoes, setCarregandoMovimentacoes] = useState(true);
  const [buscaMovimentacao, setBuscaMovimentacao] = useState("");
  const [buscaItem, setBuscaItem] = useState("");

  const { orgId: orgIdUrl } = useParams();

  useEffect(() => {
    setOrgId(decoded.orgId);
    console.log(String(orgIdUrl) !== String(decoded.orgId));

    buscarItens(decoded.orgId);
    buscarMovimentacoes(decoded.orgId);
  }, []);

  const buscarItens = async (id) => {
    setErro("");
    try {
      const response = await fetch(`${url}/itens-estoque/organizacao/${id}`
        ,{headers: { "Authorization": token}}
      );
      if (!response.ok) throw new Error(await lerMensagemErro(response, "Erro ao buscar itens de estoque"));
      const data = await response.json();
      setItens(data);
    } catch (error) {
      setErro(error.message);
    } finally {
      setCarregando(false);
    }
  };

  const buscarMovimentacoes = async (id) => {
    try {
      const response = await fetch(`${url}/itens-estoque/organizacao/${id}/movimentacoes`
        ,{headers: { "Authorization": token}}
      );
      if (!response.ok) throw new Error(await lerMensagemErro(response, "Erro ao buscar histórico de estoque"));
      const data = await response.json();
      setMovimentacoes(data);
    } catch (error) {
      setErro(error.message);
    } finally {
      setCarregandoMovimentacoes(false);
    }
  };

  const itensFiltrados = useMemo(() => {
    const termo = buscaItem.trim().toLowerCase();
    if (!termo) return itens;
    return itens.filter((obj) =>Object.values(obj).some(
      (valor)=>String(valor).toLowerCase().includes(termo))
    );
  }, [itens, buscaItem]);

  const movimentacoesFiltradas = useMemo(() => {
    const termo = buscaMovimentacao.trim().toLowerCase();
    if (!termo) return movimentacoes;
    return movimentacoes.filter((obj) =>Object.values(obj).some(
      (valor)=>String(valor).toLowerCase().includes(termo))
    );
  }, [movimentacoes, buscaMovimentacao]);

  const handleUpload = async (file) => {
    const nomeSeguro = file.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_');
    const caminho = `${Date.now()}-${nomeSeguro}`;

    const {data:uploadData, error:uploadError} = await client.
    storage.from('Produtos').upload(caminho, file);

    if (uploadError) {
      throw new Error(`Erro no upload da foto: ${uploadError.message}`);
    }


  const { data: urlData } = client
    .storage
    .from('Produtos')
    .getPublicUrl(uploadData.path);
    const publicUrl = urlData.publicUrl;
    return publicUrl;


  };

  const removerFoto = async (fotoUrl) => {
    if (fotoUrl){
      const urlParts = fotoUrl.split('/storage/v1/object/public/');
      if (urlParts.length < 2) return;

      const caminhoTotal = urlParts[1];
      const barra = caminhoTotal.indexOf('/');
      if (barra < 0) return;

      const bucket = caminhoTotal.substring(0, barra);
      const caminho = caminhoTotal.substring(barra + 1);
      console.log(`[DEBUG] Bucket: ${bucket}, Caminho: ${caminho}`);
      const {data, error } = await client.storage.from(bucket).remove([caminho]);
      if (error) {
        throw new Error(`Erro ao remover a foto antiga: ${error.message}`);
      }console.log('Resultado da remoção da foto:', data);
    }
  };

  const iniciarEdicao = (item) => {
    setEditando(item);
    reset({
      nome: item.nome,
      categoria: item.categoria,
      quantidadeTotal: item.quantidadeTotal,
      quantidadeDisponivel: item.quantidadeDisponivel,
      unidade: item.unidade,
    });
    console.log(item.fotoUrl);
    setFotoPreview(item.fotoUrl || null);
    setFotoRemovida(false);
    setErro("");
    setSucesso("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelarEdicao = () => {
    setEditando(null);
    reset();
    setFotoPreview(null);
    setFotoRemovida(false);
    setErro("");
    setSucesso("");
  };

  const onSubmit = async (data) => {
    setErro("");
    setSucesso("");

    try {
      if (editando) {
        setUploading(true);
        let fotoUrl = editando.fotoUrl;
        let fotoAntiga = null;

        if (data.foto && data.foto[0]) {
          fotoUrl = await handleUpload(data.foto[0]);
          fotoAntiga = editando.fotoUrl;
        } else if (fotoRemovida) {
          fotoUrl = null;
          fotoAntiga = editando.fotoUrl;
        }

        const response = await fetch(`${url}/itens-estoque/${editando.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: token,
          },
          body: JSON.stringify({
            organizacaoId: orgId,
            nome: data.nome,
            categoria: data.categoria,
            quantidadeTotal: Number(data.quantidadeTotal),
            quantidadeDisponivel: Number(data.quantidadeDisponivel),
            unidade: data.unidade,
            fotoUrl,
          }),
        });

        if (!response.ok) {
          throw new Error(await lerMensagemErro(response, "Erro ao editar item"));
        }

        if (fotoAntiga) {
          try {
            await removerFoto(fotoAntiga);
          } catch (err) {
            console.error(err);
          }
        }

        setEditando(null);
        setFotoPreview(null);
        setFotoRemovida(false);
        setSucesso("Item atualizado com sucesso!");
        buscarItens(orgId);
        buscarMovimentacoes(orgId);
        reset(
          {nome: "",
          categoria: "",
          quantidadeTotal: "",
          quantidadeDisponivel: "",
          unidade: "",
          foto: null
        }
        );
      } else {
        let fotoUrl = null;
        if (data.foto && data.foto[0]) {
          fotoUrl = await handleUpload(data.foto[0]);
        }

        const response = await fetch(`${url}/itens-estoque`, {
          method: "POST",
          headers: { "Content-Type": "application/json" 
            ,"Authorization": token
          },
          body: JSON.stringify({
            organizacaoId: orgId,
            nome: data.nome,
            categoria: data.categoria,
            quantidadeTotal: Number(data.quantidadeTotal),
            quantidadeDisponivel: Number(data.quantidadeDisponivel),
            unidade: data.unidade,
            fotoUrl,
          }),
        });

        if (!response.ok) {
          throw new Error(await lerMensagemErro(response, "Erro ao cadastrar item"));
        }

        setSucesso("Item cadastrado com sucesso!");
        reset(
          {nome: "",
          categoria: "",
          quantidadeTotal: "",
          quantidadeDisponivel: "",
          unidade: "",
          foto: null
        }
        );
        setFotoPreview(null);
        buscarItens(orgId);
        buscarMovimentacoes(orgId);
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

  const excluirItem = async (id) => {
    if (!window.confirm("Tem certeza que deseja excluir este item?")) return;
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/itens-estoque/${id}`, {
        method: "DELETE",
      headers:{
        "Authorization": token
      }});
      if (!response.ok) {
        throw new Error(await lerMensagemErro(response, "Erro ao excluir item"));
      }
      setSucesso("Item excluído com sucesso!");
      buscarItens(orgId);
      buscarMovimentacoes(orgId);
    } catch (error) {
      setErro(error.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-800">
            Registro de Estoque
          </h1>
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
            {editando ? "Editar Item" : "Novo Item"}
          </CardTitle>
          <CardDescription>
            {editando
              ? "Altere os campos e salve as alterações do item"
              : "Preencha os campos para cadastrar um item no estoque"}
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
                    Nome do Produto
                  </label>
                  <input
                    id="nome"
                    type="text"
                    placeholder="Nome do produto"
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
                  <label htmlFor="categoria" className="text-sm font-medium">
                    Categoria
                  </label>
                  <input
                    id="categoria"
                    type="text"
                    placeholder="Ex: Decoração, Bebida, Mobiliário..."
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...register("categoria", {
                      required: "Categoria é obrigatória",
                    })}
                  />
                  {errors.categoria && (
                    <span className="text-red-500 text-xs">
                      {errors.categoria.message}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="quantidadeTotal"
                    className="text-sm font-medium"
                  >
                    Quantidade Total
                  </label>
                  <input
                    id="quantidadeTotal"
                    type="number"
                    min="0"
                    placeholder="0"
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...register("quantidadeTotal", {
                      required: "Quantidade total é obrigatória",
                      min: { value: 0, message: "Valor mínimo é 0" },
                    })}
                  />
                  {errors.quantidadeTotal && (
                    <span className="text-red-500 text-xs">
                      {errors.quantidadeTotal.message}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="quantidadeDisponivel"
                    className="text-sm font-medium"
                  >
                    Quantidade Disponível
                  </label>
                  <input
                    id="quantidadeDisponivel"
                    type="number"
                    min="0"
                    placeholder="0"
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...register("quantidadeDisponivel", {
                      required: "Quantidade disponível é obrigatória",
                      min: { value: 0, message: "Valor mínimo é 0" },
                    })}
                  />
                  {errors.quantidadeDisponivel && (
                    <span className="text-red-500 text-xs">
                      {errors.quantidadeDisponivel.message}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="unidade" className="text-sm font-medium">
                    Unidade de medida
                  </label>
                  <input
                    id="unidade"
                    type="text"
                    placeholder="Ex: un, kg, cx, m..."
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...register("unidade", {
                      required: "Unidade é obrigatória",
                    })}
                  />
                  {errors.unidade && (
                    <span className="text-red-500 text-xs">
                      {errors.unidade.message}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="foto" className="text-sm font-medium">
                    Foto do Produto
                  </label>
                  <input
                    id="foto"
                    type="file"
                    accept="image/*"
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-gray-200 file:text-gray-900 file:font-medium file:text-sm hover:file:bg-gray-300 transition-colors"
                    {...register("foto")}
                    onChange={(e) => {
                      handleFotoChange(e);
                      register("foto").onChange(e);
                    }}
                  />
                  </div>
                  {fotoPreview && (
                    <div className="sm:col-span-2 flex flex-col items-center gap-2">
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

              <div className="flex flex-col items-center ">
                <button className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 mt-1 px-8 py-6 text-xl font-semibold text-amber-700 bg-amber-100 border border-black rounded-lg hover:bg-orange-300 transition-colors" type="submit"disabled={uploading}>
                  {uploading
                    ? "Salvando..."
                    : editando
                    ? "Salvar Alterações"
                    : "Registrar Item"}
                </button>
                {editando && (
                  <button className="mt-3 cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 px-8 py-6 text-xl font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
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
            <CardTitle className="text-xl">Itens em Estoque</CardTitle>
            <CardDescription>
              Todos os itens cadastrados na sua organização
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <input
              type="text"
              placeholder="Buscar itens no estoque..."
              value={buscaItem}
              onChange={(e) => setBuscaItem(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />

            {carregando ? (
              <p className="text-sm text-gray-500">Carregando itens...</p>
            ) : itensFiltrados.length === 0 ? (
              <p className="text-sm text-gray-500">
                {itens.length === 0
                  ? "Nenhum item cadastrado no estoque."
                  : "Nenhum item encontrado."}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">Foto</th>
                      <th className="px-4 py-3">Nome</th>
                      <th className="px-4 py-3">Categoria</th>
                      <th className="px-4 py-3">Qtd Total</th>
                      <th className="px-4 py-3">Qtd Disponível</th>
                      <th className="px-4 py-3">Unidade</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {itensFiltrados.map((item) => (
                      <tr key={item.id}>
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
                        <td className="px-4 py-3">{item.quantidadeTotal}</td>
                        <td className="px-4 py-3">{item.quantidadeDisponivel}</td>
                        <td className="px-4 py-3 text-slate-500">
                          {item.unidade}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button type="button" className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-7 gap-1 px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
                              onClick={() => iniciarEdicao(item)}
                            >
                              Editar
                            </button>
                            <button type="button" className="cursor-pointer inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:ring-3 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 h-7 gap-1 px-4 py-2 text-sm font-medium text-red-600 bg-white border rounded-lg hover:bg-gray-100 transition-colors"
                              onClick={() => excluirItem(item.id)}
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

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Histórico de Estoque</CardTitle>
            <CardDescription>
              Entradas e saídas registradas nos itens da sua organização
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <input
              type="text"
              placeholder="Buscar por nome do item..."
              value={buscaMovimentacao}
              onChange={(e) => setBuscaMovimentacao(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />

            {carregandoMovimentacoes ? (
              <p className="text-sm text-gray-500">Carregando histórico...</p>
            ) : movimentacoesFiltradas.length === 0 ? (
              <p className="text-sm text-gray-500">
                Nenhuma movimentação encontrada.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3">Tipo</th>
                      <th className="px-4 py-3">Quantidade</th>
                      <th className="px-4 py-3">Responsável</th>
                      <th className="px-4 py-3">Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {movimentacoesFiltradas.map((mov) => (
                      <tr key={mov.id}>
                        <td className="px-4 py-3 font-medium">
                          {mov.nomeItem}
                          {!mov.itemEstoqueId && (
                            <span className="ml-2 text-xs font-normal text-slate-400">
                              (removido)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-semibold rounded-full px-2.5 py-0.5 border ${
                              mov.tipo === "ENTRADA"
                                ? "bg-green-50 text-green-700 border-green-200"
                                : "bg-red-50 text-red-700 border-red-200"
                            }`}
                          >
                            {mov.tipo === "ENTRADA" ? "Entrada" : "Saída"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {mov.quantidade} {mov.unidadeItem}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {mov.usuario?.nome ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {mov.criadoEm}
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
    </div>
  );
}
