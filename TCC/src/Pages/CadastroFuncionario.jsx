import { useForm } from "react-hook-form";
import { useState,useEffect,useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "../components/ui/card";
import { AuthContext } from "#hooks/useAuth.jsx";
const url = "http://localhost:3000";

const PAPEIS = [
  { value: "ADMINISTRADOR", label: "Administrador" },
  { value: "FORNECEDOR", label: "Fornecedor" },
  { value: "FUNCIONARIO", label: "Funcionário" },
];

// Cargos simbólicos: só identificam a pessoa (ex.: responsável de tarefa),
// são cadastrados sem senha e não entram no sistema.
const PAPEIS_SIMBOLICOS = ["FUNCIONARIO"];

export function CadastroFuncionario() {
  const { register, handleSubmit, watch, formState: { errors } } = useForm();
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [organizacoes, setOrganizacoes] = useState([]);
  const navigate = useNavigate();

const{token, role, loading} =useContext(AuthContext);
  const simbolico = PAPEIS_SIMBOLICOS.includes(watch("papel"));

  useEffect(() => {
    const fetchOrgs = async () => {
      try {
        const response = await fetch(`${url}/organizacoes`,{headers:
          {
        "Authorization": token
      }});
        if (response.ok) {
          const data = await response.json();
          setOrganizacoes(data);
        }
      } catch (error) {
        console.error("Erro ao buscar organizações:", error.message);
      }
    };
    fetchOrgs();
    
  },[])

  const onSubmit = async (data) => {
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/auth/cadastrar-funcionarios`, {
        method: "POST",
        headers: { "Content-Type": "application/json",
        "Authorization": token
         },
        body: JSON.stringify({
          nome: data.nome,
          documento: data.documento,
          contato: data.contato,
          email: data.email,
          senhaHash: simbolico ? undefined : data.senha,
          papel: data.papel,
          orgId: Number(data.orgId),
          status: "ATIVO"
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Erro ao cadastrar funcionário");
      }

      setSucesso("Funcionário cadastrado com sucesso!");
    } catch (error) {
      setErro(error.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Cadastro de Funcionário</CardTitle>
          <CardDescription>Cadastre um novo funcionário no sistema</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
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
            <div className="space-y-2">
              <label htmlFor="nome" className="text-sm font-medium">
                Nome
              </label>
              <input
                id="nome"
                type="text"
                placeholder="Nome completo"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                {...register("nome", { required: "Nome é obrigatório" })}
              />
              {errors.nome && (
                <span className="text-red-500 text-xs">{errors.nome.message}</span>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="documento" className="text-sm font-medium">
                Documento (CPF/CNPJ)
              </label>
              <input
                id="documento"
                type="text"
                placeholder="000.000.000-00"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                {...register("documento", { required: "Documento é obrigatório" })}
              />
              {errors.documento && (
                <span className="text-red-500 text-xs">{errors.documento.message}</span>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="contato" className="text-sm font-medium">
                Contato
              </label>
              <input
                id="contato"
                type="text"
                placeholder="(00) 00000-0000"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                {...register("contato", { required: "Contato é obrigatório" })}
              />
              {errors.contato && (
                <span className="text-red-500 text-xs">{errors.contato.message}</span>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                E-mail
              </label>
              <input
                id="email"
                type="email"
                placeholder="funcionario@empresa.com"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                {...register("email", { required: "E-mail é obrigatório" })}
              />
              {errors.email && (
                <span className="text-red-500 text-xs">{errors.email.message}</span>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="papel" className="text-sm font-medium">
                Papel
              </label>
              <select
                id="papel"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
                {...register("papel", { required: "Papel é obrigatório" })}
              >
                <option value="">Selecione o papel</option>
                {PAPEIS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              {errors.papel && (
                <span className="text-red-500 text-xs">{errors.papel.message}</span>
              )}
            </div>
            {simbolico ? (
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2">
                Cargo simbólico: a pessoa fica registrada (por exemplo, como responsável de tarefas),
                mas não tem senha nem acesso ao sistema.
              </p>
            ) : (
              <div className="space-y-2">
                <label htmlFor="senha" className="text-sm font-medium">
                  Senha
                </label>
                <input
                  id="senha"
                  type="password"
                  placeholder="Crie uma senha"
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  {...register("senha", { required: "Senha é obrigatória" })}
                />
                {errors.senha && (
                  <span className="text-red-500 text-xs">{errors.senha.message}</span>
                )}
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="orgId" className="text-sm font-medium">
                Organização
              </label>
              <select
                id="orgId"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
                {...register("orgId", { required: "Organização é obrigatória" })}
              >
                <option value="">Selecione a organização</option>
                {organizacoes.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.nome}
                  </option>
                ))}
              </select>
              {errors.orgId && (
                <span className="text-red-500 text-xs">{errors.orgId.message}</span>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <Button  type="submit" 
            className="mt-5 px-8 py-6 text-xl font-semibold text-amber-700 bg-amber-100 border border-black rounded-lg hover:bg-orange-300 transition-colors"
>
              Cadastrar Funcionário
            </Button>
            
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
