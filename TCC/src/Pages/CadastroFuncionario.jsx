import { useForm } from "react-hook-form";
import { useState,useEffect,useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "../components/ui/card";
import { AuthContext } from "#hooks/useAuth.jsx";
import { comMascara, formatarCpf, formatarTelefone } from "#lib/mascaras.js";
import { lerMensagemErro } from "#lib/api.js";
import { PERMISSOES, nomePermissao } from "#lib/permissoes.js";
const url = "http://localhost:3000";

const PAPEIS_SIMBOLICOS = ["FUNCIONARIO"];

// Administradores só podem ser da organização principal (a dona do sistema).
const ORGANIZACAO_ADMINISTRADORA_ID = 1;

const CAMPO = "w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white";

export function CadastroFuncionario() {
  const { register, handleSubmit, watch, reset, setValue, formState: { errors } } = useForm();
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [organizacoes, setOrganizacoes] = useState([]);
  const navigate = useNavigate();

  const [colaboradores, setColaboradores] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [erroLista, setErroLista] = useState("");
  const [sucessoLista, setSucessoLista] = useState("");
  const [editandoId, setEditandoId] = useState(null);
  const [edicao, setEdicao] = useState(false);

const{token, role, loading} =useContext(AuthContext);
  const papelEscolhido = watch("papel");
  const simbolico = PAPEIS_SIMBOLICOS.includes(papelEscolhido);
  const ehAdministrador = papelEscolhido === "ADMINISTRADOR";
  const organizacoesDisponiveis = ehAdministrador
    ? organizacoes.filter((o) => o.id === ORGANIZACAO_ADMINISTRADORA_ID)
    : organizacoes;

  // Ao escolher administrador, a organização só pode ser a principal.
  useEffect(() => {
    if (ehAdministrador && organizacoes.length > 0) setValue("orgId", String(ORGANIZACAO_ADMINISTRADORA_ID));
  }, [ehAdministrador, organizacoes, setValue]);

  const buscarColaboradores = async () => {
    try {
      const response = await fetch(`${url}/auth/colaboradores`, {
        headers: { "Authorization": token },
      });
      if (!response.ok) throw new Error(await lerMensagemErro(response, "Erro ao buscar colaboradores"));
      setColaboradores(await response.json());
    } catch (error) {
      setErroLista(error.message);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    buscarColaboradores();
  }, []);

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
          cargo: data.cargo,
          orgId: Number(data.orgId),
        }),
      });

      if (!response.ok) {
        throw new Error(await lerMensagemErro(response, "Erro ao cadastrar funcionário"));
      }

      setSucesso("Funcionário cadastrado com sucesso!");
      reset();
      buscarColaboradores();
    } catch (error) {
      setErro(error.message);
    }
  };

  const iniciarEdicao = (usuario) => {
    setErro("");
    setSucesso("");
    setEditandoId(usuario.id);
    setEdicao(true);
    reset({
      nome: usuario.nome,
      documento: formatarCpf(usuario.documento),
      contato: formatarTelefone(usuario.contato),
      email: usuario.email,
      papel: usuario.papel,
      cargo: usuario.cargo ?? "",
      orgId: String(usuario.vinculos?.[0]?.organizacaoId ?? ""),
      senha: "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelarEdicao = () => {
    setEditandoId(null);
    setEdicao(false);
    setErro("");
    setSucesso("");
    reset({ nome: "", documento: "", contato: "", email: "", cargo: "", papel: "", orgId: "", senha: "" });
  };

  const salvarEdicao = async (data) => {
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/auth/${editandoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "Authorization": token },
        body: JSON.stringify({
          nome: data.nome,
          documento: data.documento,
          contato: data.contato,
          email: data.email,
          papel: data.papel,
          cargo: data.cargo,
          senhaHash: simbolico ? undefined : data.senha || undefined,
          orgId: data.orgId ? Number(data.orgId) : undefined,
        }),
      });
      if (!response.ok) throw new Error(await lerMensagemErro(response, "Erro ao editar colaborador"));
      cancelarEdicao();
      setSucesso("Colaborador atualizado com sucesso!");
      buscarColaboradores();
    } catch (error) {
      setErro(error.message);
    }
  };

  const excluirColaborador = async (usuario) => {
    if (!window.confirm(`Tem certeza que deseja excluir ${usuario.nome}?`)) return;
    setErroLista("");
    setSucessoLista("");
    try {
      const response = await fetch(`${url}/auth/${usuario.id}`, {
        method: "DELETE",
        headers: { "Authorization": token },
      });
      if (!response.ok) throw new Error(await lerMensagemErro(response, "Erro ao excluir colaborador"));
      setSucessoLista("Colaborador excluído com sucesso!");
      buscarColaboradores();
    } catch (error) {
      setErroLista(error.message);
    }
  };

  const colaboradoresFiltrados = colaboradores.filter((u) => {
    const termo = busca.toLowerCase();
    return (
      u.nome.toLowerCase().includes(termo) ||
      u.email.toLowerCase().includes(termo) ||
      u.documento.toLowerCase().includes(termo) ||
      (u.cargo ?? "").toLowerCase().includes(termo)
    );
  });


  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-7xl mx-auto space-y-6">
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">
            {edicao ? "Editar Colaborador" : "Cadastro de Colaborador"}
          </CardTitle>
          <CardDescription>
            {edicao
              ? "Altere os campos abaixo e salve a edição"
              : "Cadastre um novo colaborador no sistema"}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(edicao ? salvarEdicao : onSubmit)}>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {erro && (
              <div className="sm:col-span-2 bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
                {erro}
              </div>
            )}
            {sucesso && (
              <div className="sm:col-span-2 bg-green-50 text-green-600 text-sm p-3 rounded-lg border border-green-200">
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
                CPF
              </label>
              <input
                id="documento"
                type="text"
                inputMode="numeric"
                placeholder="000.000.000-00"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                {...comMascara(register("documento", { required: "Documento é obrigatório" }), formatarCpf)}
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
                inputMode="numeric"
                placeholder="(00) 00000-0000"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                {...comMascara(register("contato", { required: "Contato é obrigatório" }), formatarTelefone)}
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
              <label htmlFor="cargo" className="text-sm font-medium">
                Cargo
              </label>
              <input
                id="cargo"
                type="text"
                placeholder="Ex: Garçom, Cozinheiro, Gerente de eventos"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                {...register("cargo", { required: "Cargo é obrigatório" })}
              />
              {errors.cargo && (
                <span className="text-red-500 text-xs">{errors.cargo.message}</span>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="papel" className="text-sm font-medium">
                Permissão
              </label>
              <select
                id="papel"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
                {...register("papel", { required: "Permissão é obrigatória" })}
              >
                <option value="">Selecione a permissão</option>
                {PERMISSOES.map((p) => (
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
              <p className="self-end text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2">
                Cargo simbólico: a pessoa fica registrada (por exemplo, como responsável de tarefas),
                mas não tem senha nem acesso ao sistema.
              </p>
            ) : (
              <div className="space-y-2">
                <label htmlFor="senha" className="text-sm font-medium">
                  {edicao ? "Nova senha" : "Senha"}
                </label>
                <input
                  id="senha"
                  type="password"
                  placeholder={edicao ? "Deixe em branco para manter a atual" : "Crie uma senha"}
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  {...register("senha", { required: edicao ? false : "Senha é obrigatória" })}
                />
                {errors.senha && (
                  <span className="text-red-500 text-xs">{errors.senha.message}</span>
                )}
              </div>
            )}
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="orgId" className="text-sm font-medium">
                Organização
              </label>
              <select
                id="orgId"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
                {...register("orgId", {
                  required: "Organização é obrigatória",
                  validate: (valor) =>
                    !ehAdministrador ||
                    Number(valor) === ORGANIZACAO_ADMINISTRADORA_ID ||
                    "Administrador só pode ser da organização principal",
                })}
              >
                <option value="">Selecione a organização</option>
                {organizacoesDisponiveis.map((org) => (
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
            <button className="inline-flex shrink-0 items-center justify-center bg-clip-padding whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 mt-5 cursor-pointer px-8 py-6 text-xl font-semibold text-amber-700 bg-amber-100 border border-black rounded-lg hover:bg-orange-300 transition-colors"  type="submit"
>
              {edicao ? "Salvar edição" : "Cadastrar Colaborador"}
            </button>
            {edicao && (
              <button className="inline-flex shrink-0 items-center justify-center border bg-clip-padding font-medium whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 hover:text-foreground h-8 gap-1.5 text-base p-5 border-black rounded-lg hover:bg-orange-300 transition-colors cursor-pointer" type="button" onClick={cancelarEdicao}>
                Cancelar edição
              </button>
            )}
          </CardFooter>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Colaboradores cadastrados</CardTitle>
          <CardDescription>
            Pesquise, edite e exclua os usuários do sistema (exceto clientes)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {erroLista && (
            <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
              {erroLista}
            </div>
          )}
          {sucessoLista && (
            <div className="bg-green-50 text-green-600 text-sm p-3 rounded-lg border border-green-200">
              {sucessoLista}
            </div>
          )}

          <input
            type="text"
            placeholder="Pesquisar por nome, e-mail ou documento..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className={CAMPO}
          />

          {carregando ? (
            <p className="text-sm text-gray-500">Carregando colaboradores...</p>
          ) : colaboradoresFiltrados.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum colaborador encontrado.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3">Nome</th>
                    <th className="px-4 py-3">E-mail</th>
                    <th className="px-4 py-3">Documento</th>
                    <th className="px-4 py-3">Contato</th>
                    <th className="px-4 py-3">Cargo</th>
                    <th className="px-4 py-3">Permissão</th>
                    <th className="px-4 py-3">Organização</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {colaboradoresFiltrados.map((u) => (
                    <tr key={u.id} >
                      <td className="px-4 py-3">{u.nome}</td>
                      <td className="px-4 py-3">{u.email}</td>
                      <td className="px-4 py-3">{u.documento}</td>
                      <td className="px-4 py-3">{u.contato || "—"}</td>
                      <td className="px-4 py-3">{u.cargo || "—"}</td>
                      <td className="px-4 py-3">{nomePermissao(u.papel)}</td>
                      <td className="px-4 py-3">{u.vinculos?.[0]?.organizacao?.nome ?? "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button type="button" className="inline-flex shrink-0 items-center justify-center rounded-lg border bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 border-border bg-background hover:bg-muted cursor-pointer hover:text-foreground h-7 gap-1 px-3" onClick={() => iniciarEdicao(u)}>
                            Editar
                          </button>
                          <button type="button" className="inline-flex shrink-0 items-center justify-center rounded-lg text-red-600 border bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-destructive/40 focus-visible:ring-3 focus-visible:ring-destructive/20 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 border-border bg-background hover:bg-muted cursor-pointer text-destructive h-7 gap-1 px-3" onClick={() => excluirColaborador(u)}>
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
