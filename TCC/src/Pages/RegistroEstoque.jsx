import { useForm } from "react-hook-form";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "../components/ui/card";
import { jwtDecode } from "jwt-decode";
import { createClient } from '@supabase/supabase-js'
const url = "http://localhost:3000";


const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);


function decodificarToken(token) {
  try {
    if (!token) throw new Error("Token não encontrado no localStorage.");
    return jwtDecode(token);
  } catch (error) {
    console.error("Token inválido:", error);
  }
}

export function RegistroEstoque() {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();

  const [orgId, setOrgId] = useState(null);
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [uploading, setUploading] = useState(false);
  const [fotoPreview, setFotoPreview] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }
    const payload = decodificarToken(token);
    if (!payload|| !payload.orgId) {
      setErro(payload.cargo);
      navigate("/login");
      return;
    }
    setOrgId(payload.orgId);
    buscarItens(payload.orgId);
  }, []);

  const buscarItens = async (id) => {
    setErro("");
    try {
      const response = await fetch(`${url}/itens-estoque/organizacao/${id}`
        ,{headers: { "Authorization": localStorage.getItem("token")}}
      );
      if (!response.ok) throw new Error("Erro ao buscar itens de estoque");
      const data = await response.json();
      setItens(data);
    } catch (error) {
      setErro(error.message);
    } finally {
      setCarregando(false);
    }
  };

  const handleUpload = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('path', `${file.name}`);

    const {data:uploadData, error:uploadError} = await client.
    storage.from('Produtos').upload(formData.get('path'), formData.get('file'));

    
    if (uploadError) {
    console.error('Erro no upload:', uploadError.message)
    return;
  }


  const { data: urlData } = client
    .storage
    .from('Produtos')
    .getPublicUrl(uploadData.path);
    const publicUrl = urlData.publicUrl;
    return publicUrl;


  };

  const onSubmit = async (data) => {
    setErro("");
    setSucesso("");
    setUploading(true);

    try {
      let fotoUrl = null;
      if (data.foto && data.foto[0]) {
        fotoUrl = await handleUpload(data.foto[0]);
      }

      const response = await fetch(`${url}/itens-estoque`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
        const text = await response.text();
        throw new Error(text || "Erro ao cadastrar item");
      }

      setSucesso("Item cadastrado com sucesso!");
      reset();
      setFotoPreview(null);
      buscarItens(orgId);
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
    } else {
      setFotoPreview(null);
    }
  };

  const excluirItem = async (id) => {
    if (!window.confirm("Tem certeza que deseja excluir este item?")) return;
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/itens-estoque/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Erro ao excluir item");
      }
      setSucesso("Item excluído com sucesso!");
      buscarItens(orgId);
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
            <CardTitle className="text-xl">Novo Item</CardTitle>
            <CardDescription>
              Preencha os campos para cadastrar um item no estoque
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
                  {fotoPreview && (
                    <img
                      src={fotoPreview}
                      alt="Preview"
                      className="mt-2 h-24 w-24 object-cover rounded-lg border border-gray-200"
                    />
                  )}
                </div>
              </div>

              <Button type="submit" 
              className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
              disabled={uploading}>
                {uploading ? "Registrando..." : "Registrar Item"}
              </Button>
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
            {carregando ? (
              <p className="text-sm text-gray-500">Carregando itens...</p>
            ) : itens.length === 0 ? (
              <p className="text-sm text-gray-500">
                Nenhum item cadastrado no estoque.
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
                    {itens.map((item) => (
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
                          <div className="flex items-center justify-end">
                            <Button
                              size="sm"
                              className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
                              variant="destructive"
                              onClick={() => excluirItem(item.id)}
                            >
                              Excluir
                            </Button>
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
    </div>
  );
}
