import { useForm } from "react-hook-form";
import { useState,useEffect,useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { AuthContext } from "#hooks/useAuth.jsx";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "../../components/ui/card";
import { jwtDecode } from "jwt-decode";
const url = "http://localhost:3000";

export function CadastroCliente() {
  const { register, handleSubmit, formState: { errors } } = useForm();
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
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

  const login = async (email, senha) =>{
    try {
      const response = await fetch(`${url}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email,
          senha: senha,
        }),
      });
      const text = await response.text();
      const result = text ? JSON.parse(text) : {};

      if (!response.ok) {
        
        throw new Error(response.message || "Credenciais inválidas");
      }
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
  }
  catch (error) {
      setErro(error.message);
    }
}

useEffect(()=>{
  if(token&&role&&!loading&&decoded){
    navigate("/encomendar-evento")
          
      }
    },[token, role, loading,decoded])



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
          papel: "CLIENTE",
        }),
      });

      await login(data.email, data.senha)

      if (!response.ok) {
        throw new Error(result.message || text || "Erro ao cadastrar");
      }

    } catch (error) {
      setErro(error.message);
    }
  };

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
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <Button type="submit" className="w-full">
              Cadastrar
            </Button>
            <div className="text-sm text-gray-500">
              Já tem uma conta?{" "}
              <Link to="/login" className="text-amber-600 hover:underline">
                Faça login
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
