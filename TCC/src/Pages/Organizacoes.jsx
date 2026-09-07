import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../components/ui/card";
import {jwtDecode} from "jwt-decode";
import dayjs from "dayjs";
const url = "http://localhost:3000";


export function Organizacoes() {
  const navigate = useNavigate();
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const [organizacoes, setOrganizacoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const [editandoId, setEditandoId] = useState(null);
  const [editandoNome, setEditandoNome] = useState("");
  const [editandoDocumento, setEditandoDocumento] = useState("");

function decodificarToken(token) {
  try {
    if (!token) {
      throw new Error("Token não encontrado no localStorage.");
    }
    else{
      return jwtDecode(token);
     
    }
  } catch (error) {
      console.error("Token inválido:", error);
  }
}
  const buscarOrganizacoes = async () => {
    setErro("");
    try {
      const response = await fetch(`${url}/organizacoes`,{headers: {"Authorization": localStorage.getItem("token") }});
      if (!response.ok|| response.status===401){
        localStorage.removeItem('token');
        navigate("/login");
      }
      const data = await response.json();
      setOrganizacoes(data);
    } catch (error) {
      setErro(error.message);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }
    const payloadDecode = decodificarToken(token);
    if (!payloadDecode || payloadDecode.cargo !== "ADMINISTRADOR") {
      //modificar essa função depois, preciso pensar em como redirecionar cada cargo
      return;
    }
    buscarOrganizacoes();
  }, []);

  const criarOrganizacao = async (data) => {
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/organizacoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": localStorage.getItem("token") },
        body: JSON.stringify({
          nome: data.nome,
          documento: data.documento,
        
        }),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Erro ao criar organização");
      }
      setSucesso("Organização criada com sucesso!");
      reset({ nome: "", documento: "" });
      buscarOrganizacoes();
    } catch (error) {
      setErro(error.message);
    }
  };

  const iniciarEdicao = (org) => {
    setEditandoId(org.id);
    setEditandoNome(org.nome);
    setEditandoDocumento(org.documento ?? "");
  };

  const salvarEdicao = async (id) => {
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/organizacoes/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Authorization": localStorage.getItem("token") },
        body: JSON.stringify({
          nome: editandoNome,
          documento: editandoDocumento,
          atualizadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss')
        }),
        
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Erro ao editar organização");
      }
      setSucesso("Organização atualizada com sucesso!");
      setEditandoId(null);
      buscarOrganizacoes();
    } catch (error) {
      setErro(error.message);
    }
  };

  const excluirOrganizacao = async (id) => {
    if (!window.confirm("Tem certeza que deseja excluir esta organização?")) return;
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/organizacoes/${id}`, {
        headers: { "Authorization": localStorage.getItem("token") },
        method: "DELETE",
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Erro ao excluir organização");
      }
      setSucesso("Organização excluída com sucesso!");
      buscarOrganizacoes();
    } catch (error) {
      setErro(error.message);
    }
  };

  const organizacoesFiltradas = organizacoes.filter((org) => {
    const termo = busca.toLowerCase();
    return (
      org.nome.toLowerCase().includes(termo) ||
      (org.documento && org.documento.toLowerCase().includes(termo))
    );
  });

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-800">Organizações</h1>
         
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
            <CardTitle className="text-xl">Nova Organização</CardTitle>
            <CardDescription>
              Preencha os campos abaixo para criar uma organização
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(criarOrganizacao)}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="nome" className="text-sm font-medium">
                    Nome da organização
                  </label>
                  <input
                    id="nome"
                    type="text"
                    placeholder="Nome da organização"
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
                  <label htmlFor="documento" className="text-sm font-medium">
                    Documento (CNPJ)
                  </label>
                  <input
                    id="documento"
                    type="text"
                    placeholder="00.000.000/0000-00"
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...register("documento", {
                      required: "Documento é obrigatório",
                    })}
                  />
                  {errors.documento && (
                    <span className="text-red-500 text-xs">
                      {errors.documento.message}
                    </span>
                  )}
                </div>
              </div>
              <Button type="submit">Criar Organização</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Lista de Organizações</CardTitle>
            <CardDescription>
              Pesquise, visualize e edite as organizações cadastradas
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <input
              type="text"
              placeholder="Pesquisar por nome ou documento..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />

            {carregando ? (
              <p className="text-sm text-gray-500">Carregando organizações...</p>
            ) : organizacoesFiltradas.length === 0 ? (
              <p className="text-sm text-gray-500">
                Nenhuma organização encontrada.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">ID</th>
                      <th className="px-4 py-3">Nome</th>
                      <th className="px-4 py-3">Documento</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {organizacoesFiltradas.map((org) => (
                      <tr key={org.id}>
                        <td className="px-4 py-3 text-slate-500">{org.id}</td>
                        <td className="px-4 py-3">
                          {editandoId === org.id ? (
                            <input
                              value={editandoNome}
                              onChange={(e) => setEditandoNome(e.target.value)}
                              className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                            />
                          ) : (
                            org.nome
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {editandoId === org.id ? (
                            <input
                              value={editandoDocumento}
                              onChange={(e) =>
                                setEditandoDocumento(e.target.value)
                              }
                              className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                            />
                          ) : (
                            org.documento
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            {editandoId === org.id ? (
                              <>
                                <Button
                                  size="sm"
                                  onClick={() => salvarEdicao(org.id)}
                                >
                                  Salvar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditandoId(null)}
                                >
                                  Cancelar
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => iniciarEdicao(org)}
                                >
                                  Editar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => excluirOrganizacao(org.id)}
                                >
                                  Excluir
                                </Button>
                              </>
                            )}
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
