import { useForm } from "react-hook-form";
import { useEffect, useState,useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthContext } from "#hooks/useAuth.jsx";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "../components/ui/card";
import {jwtDecode} from "jwt-decode";
import logo from "../assets/logo.png";
import { extrairMensagem } from "#lib/api.js";
const url = "http://localhost:3000";

export function Login() {
  const { register, handleSubmit, formState: { errors } } = useForm();
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const navigate = useNavigate();
  const{token,setToken,setRole, role, loading,setDecoded, decoded} =useContext(AuthContext);
  
  const ROTAS_POR_CARGO= (orgId) => {
    return{
    ADMINISTRADOR: `/registro-estoque/${orgId}`,
    CLIENTE: "/encomendar-evento",
    FORNECEDOR: `/registro-estoque/${orgId}`,
    }
  }
  
 useEffect(()=>{
  if(token&&role&&!loading&&decoded){
    navigate(ROTAS_POR_CARGO(decoded.orgId)[role]||"/")
          
      }
    },[token, role, loading,decoded])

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

  const onSubmit = async (data) => {
    setErro("");
    setSucesso("");
    try {
      const response = await fetch(`${url}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: data.email,
          senha: data.senha,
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
      
      localStorage.setItem("token", result.token);
      const decode=  decodificarToken(result.token);
      setDecoded(decode);
      setToken(result.token);
      setRole(decode.cargo);
    
    } catch (error) {
      setErro(error.message);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 py-8">
      <img src={logo} alt="Event Planner" className="h-40 w-auto mix-blend-multiply" />
      <p className="mt-2 mb-6 max-w-md text-center text-lg font-medium text-amber-900">
        Bem vindo ao Event Planner, faça seu login para utilizar nosso sistema!
      </p>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Entrar</CardTitle>
          <CardDescription>Faça login para acessar o sistema</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            {erro!="" && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
                {erro}
              </div>
            )}
            {sucesso!=""  && (
              <div className="bg-green-50 text-green-600 text-sm p-3 rounded-lg border border-green-200">
                {sucesso}
              </div>
            )}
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
                placeholder="Sua senha"
                className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                {...register("senha", { required: "Senha é obrigatória" })}
              />
              {errors.senha && (
                <span className="text-red-500 text-xs">{errors.senha.message}</span>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 ">
            <button className="inline-flex shrink-0 items-center bg-clip-padding whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 h-8 gap-1.5 mt-4 px-6 cursor-pointer text-base bg-amber-100 text-amber-700 hover:bg-amber-300 font-bold border border-amber-700 rounded-lg justify-center" type="submit">
              Entrar
            </button>
            <div className="text-sm text-gray-500">
              Não tem uma conta?{" "}
              <Link to="/cadastrar-cliente" className="text-amber-600 hover:underline">
                Cadastre-se como cliente
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
