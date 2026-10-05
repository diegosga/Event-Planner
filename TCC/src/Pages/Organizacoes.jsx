import { useEffect, useState, useContext } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../components/ui/card";
import {jwtDecode} from "jwt-decode";
import { AuthContext } from "#hooks/useAuth.jsx";
import dayjs from "dayjs";
import { comMascara, formatarCnpj, formatarTelefone } from "#lib/mascaras.js";
const url = "http://localhost:3000";


export function Organizacoes() {
  const { token,decoded} = useContext(AuthContext);
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const [organizacoes, setOrganizacoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const [editandoId, setEditandoId] = useState(null);

  const buscarOrganizacoes = async () => {
    setErro("");
    try {
      const response = await fetch(`${url}/organizacoes`,{
        
  headers: {
    "Authorization": token
  }
      });
      const data = await response.json();
      setOrganizacoes(data);
    } catch (error) {
      setErro(error.message);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    buscarOrganizacoes();
  }, []);

  const criarOrganizacao = async (data) => {
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/organizacoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json",
    "Authorization": token
  
      } ,
        body: JSON.stringify({
          nome: data.nome,
          documento: data.documento,
          contato: data.contato
        
        }),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Erro ao criar organização");
      }
      setSucesso("Organização criada com sucesso!");
      reset({ nome: "", documento: "" , contato:""});
      buscarOrganizacoes();
    } catch (error) {
      setErro(error.message);
    }
  };

  const iniciarEdicao = (org) => {
    setErro("");
    setSucesso("");
    setEditandoId(org.id);
    reset({ nome: org.nome, documento: formatarCnpj(org.documento), contato: formatarTelefone(org.contato) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelarEdicao = () => {
    setEditandoId(null);
    reset({ nome: "", documento: "", contato: "" });
  };

  const salvarEdicao = async (data) => {
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/organizacoes/${editandoId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json","Authorization": token },
        body: JSON.stringify({
          nome: data.nome,
          documento: data.documento,
          contato: data.contato,
          atualizadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss')
        }),

      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Erro ao editar organização");
      }
      setSucesso("Organização atualizada com sucesso!");
      cancelarEdicao();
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
        headers: { "Authorization": token },
        method: "DELETE",
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Erro ao excluir organização");
      }
      setSucesso("Organização excluída com sucesso!");
      if (editandoId === id) cancelarEdicao();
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
            <CardTitle className="text-xl">
              {editandoId ? "Editar Organização" : "Nova Organização"}
            </CardTitle>
            <CardDescription>
              {editandoId
                ? "Altere os campos abaixo e salve a edição"
                : "Preencha os campos abaixo para criar uma organização"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(editandoId ? salvarEdicao : criarOrganizacao)}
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
                    inputMode="numeric"
                    placeholder="00.000.000/0000-00"
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...comMascara(register("documento", {
                      required: "Documento é obrigatório",
                    }), formatarCnpj)}
                  />
                  {errors.documento && (
                    <span className="text-red-500 text-xs">
                      {errors.documento.message}
                    </span>
                  )}
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <label htmlFor="contato" className="text-sm font-medium">
                    Contato
                  </label>
                  <input
                    id="contato"
                    type="text"
                    inputMode="numeric"
                    placeholder="(00) 00000-0000"
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    {...comMascara(register("contato", {
                      required: "Contato é obrigatório",
                    }), formatarTelefone)}
                  />
                  {errors.contato && (
                    <span className="text-red-500 text-xs">
                      {errors.contato.message}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-center ">
              <button className="inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 mt-5 px-8 py-6 text-xl font-semibold text-amber-700 bg-amber-100 border border-black rounded-lg hover:bg-orange-300 transition-colors cursor-pointer"
              type="submit"
              >{editandoId ? "Salvar edição" : "Cadastrar Organização"}</button>
              {editandoId && (
                <button className="inline-flex shrink-0 items-center justify-center border bg-clip-padding font-medium whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 hover:text-foreground h-8 gap-1.5 mt-2 text-base p-5 border-black rounded-lg hover:bg-orange-300 transition-colors cursor-pointer" type="button" onClick={cancelarEdicao}>
                  Cancelar edição
                </button>
              )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Lista de Organizações Parceiras</CardTitle>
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
                      <th className="px-4 py-3">Nome</th>
                      <th className="px-4 py-3">Documento</th>
                      <th className="px-4 py-3">Contato</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {organizacoesFiltradas.map((org) => (
                      <tr key={org.id}>
                        <td className="px-4 py-3">{org.nome}</td>
                        <td className="px-4 py-3">{org.documento}</td>
                        <td className="px-4 py-3">{org.contato}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button type="button" className="inline-flex shrink-0 items-center justify-center rounded-2xl border bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 border-border bg-background hover:bg-muted hover:text-foreground h-7 gap-1 px-3 cursor-pointer"
                              onClick={() => iniciarEdicao(org)}
                            >
                              Editar
                            </button>
                            <button type="button" className="inline-flex shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:ring-3 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 h-7 gap-1 px-3 cursor-pointer"
                              onClick={() => excluirOrganizacao(org.id)}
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
    </div>
  );
}
