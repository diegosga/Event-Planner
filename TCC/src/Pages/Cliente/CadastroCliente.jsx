import { useForm } from "react-hook-form";
import { useState,useEffect,useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthContext } from "#hooks/useAuth.jsx";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "../../components/ui/card";
import { jwtDecode } from "jwt-decode";
import { comMascara, formatarCpf, formatarTelefone } from "#lib/mascaras.js";
import { apiFetch, extrairMensagem, lerMensagemErro } from "#lib/api.js";
const url = "http://localhost:3000";

export function CadastroCliente() {
  const { register, handleSubmit, formState: { errors } } = useForm();
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [confirmacao, setConfirmacao] = useState(null);
  const navigate = useNavigate();
  const{token,setToken,setRole, role, loading,setDecoded, decoded} =useContext(AuthContext);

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

  const obterToken = async (email, senha) =>{
      const response = await fetch(`${url}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email,
          senha: senha,
        }),
      });
      const text = await response.text();

      if (!response.ok) {
        throw new Error(extrairMensagem(text, "Credenciais inválidas"));
      }
      const result = text ? JSON.parse(text) : {};
      if (!result.token) {
      throw new Error("Resposta da API não contém o token JWT.");
    }
      console.log("Resposta da API:", text); 
      console.log("Status da resposta:", response.status);
      return result.token;
}

  const entrar = (tokenJwt) => {
      localStorage.setItem("token", tokenJwt);
      const decode=  decodificarToken(tokenJwt);
      setDecoded(decode);
      setToken(tokenJwt);
      setRole(decode.cargo);
  }

useEffect(()=>{
  if(token&&role&&!loading&&decoded){
    navigate("/encomendar-evento")
          
      }
    },[token, role, loading,decoded])

  // Enquanto o cliente não envia a mensagem do QR code, consulta se o WhatsApp já foi confirmado.
  useEffect(()=>{
    if(!confirmacao || confirmacao.confirmado) return;
    const intervalo = setInterval(async () => {
      const dados = await apiFetch("/whatsapp/confirmacao", { token: confirmacao.token }).catch(() => null);
      if (dados?.confirmado) setConfirmacao((atual) => atual && { ...atual, confirmado: true });
    }, 3000);
    return () => clearInterval(intervalo);
  },[confirmacao])


  const onSubmit = async (data) => {
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/auth/cadastro`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: data.nome,
          documento: data.documento,
          contato: data.contato,
          email: data.email,
          senhaHash: data.senha,
          vaiReceberNovidades: !!data.vaiReceberNovidades,
          papel: "CLIENTE",
        }),
      });

      if (!response.ok) {
        throw new Error(await lerMensagemErro(response, "Erro ao cadastrar"));
      }

      const tokenJwt = await obterToken(data.email, data.senha);
      // Quem pediu novidades confirma o WhatsApp pelo QR code antes de entrar no sistema.
      const dados = data.vaiReceberNovidades
        ? await apiFetch("/whatsapp/confirmacao", { token: tokenJwt }).catch(() => null)
        : null;
      if (dados?.disponivel && !dados.confirmado) setConfirmacao({ ...dados, token: tokenJwt });
      else entrar(tokenJwt);

    } catch (error) {
      setErro(error.message);
    }
  };

  if (confirmacao) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Confirme seu WhatsApp</CardTitle>
            <CardDescription>
              Aponte a câmera do celular para o QR code e envie a mensagem que já vem pronta para receber nossas novidades
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            {confirmacao.confirmado ? (
              <div className="w-full bg-green-50 text-green-600 text-sm p-3 rounded-lg border border-green-200 text-center">
                WhatsApp confirmado! Você vai receber nossas novidades por lá.
              </div>
            ) : (
              <>
                <img src={confirmacao.qr} alt="QR code para abrir a conversa no WhatsApp" className="h-64 w-64 rounded-lg border border-gray-200" />
                <a href={confirmacao.link} target="_blank" rel="noreferrer" className="text-sm text-amber-600 hover:underline">
                  Está no celular? Abra o WhatsApp por aqui
                </a>
                <p className="text-sm text-gray-500">Aguardando sua mensagem…</p>
              </>
            )}
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <button className="cursor-pointer inline-flex shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/80 h-8 gap-1.5 px-3 w-full" type="button" onClick={() => entrar(confirmacao.token)}>
              {confirmacao.confirmado ? "Entrar no sistema" : "Continuar sem confirmar"}
            </button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Cadastro de Cliente</CardTitle>
          <CardDescription>Crie sua conta para usar o sistema</CardDescription>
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
                placeholder="Seu nome completo"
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
                placeholder="seu@email.com"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                {...register("email", { required: "E-mail é obrigatório" })}
              />
              {errors.email && (
                <span className="text-red-500 text-xs">{errors.email.message}</span>
              )}
            </div>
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
            {/* O "!" vence as regras globais de input/label definidas em CriarEventos.css */}
            <div className="flex items-center gap-2">
              <input
                id="vaiReceberNovidades"
                type="checkbox"
                className="h-4! w-4! shrink-0 p-0! cursor-pointer accent-amber-500"
                {...register("vaiReceberNovidades")}
              />
              <label htmlFor="vaiReceberNovidades" className="text-xs! font-normal! leading-snug text-gray-600! cursor-pointer select-none">
                Clique aqui para receber novidades sobre nossos eventos e os serviços que oferecemos
              </label>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <button className="cursor-pointer inline-flex shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/80 h-8 gap-1.5 px-3 w-full" type="submit">
              Cadastrar
            </button>
            <div className="text-sm text-gray-500">
              Já tem uma conta?{" "}
              <Link to="/" className="text-amber-600 hover:underline">
                Faça login
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
