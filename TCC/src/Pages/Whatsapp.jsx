import { useContext, useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../components/ui/card";
import { AuthContext } from "#hooks/useAuth.jsx";
import { apiFetch } from "#lib/api.js";

export function Whatsapp() {
  const { token } = useContext(AuthContext);
  const [status, setStatus] = useState(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    const consultar = async () => {
      try {
        const dados = await apiFetch("/whatsapp/status", { token });
        if (!ativo) return;
        setStatus(dados);
        setErro("");
      } catch (error) {
        if (ativo) setErro(error.message);
      }
    };
    consultar();
    // O QR code é trocado a cada poucos segundos e o estado muda quando o celular lê, então a tela se atualiza sozinha.
    const intervalo = setInterval(consultar, 3000);
    return () => {
      ativo = false;
      clearInterval(intervalo);
    };
  }, [token]);

  const desconectar = async () => {
    if (!window.confirm("Desconectar o WhatsApp? As novidades deixam de ser enviadas até um novo QR code ser lido.")) return;
    setErro("");
    try {
      setStatus(await apiFetch("/whatsapp/desconectar", { token, method: "POST" }));
    } catch (error) {
      setErro(error.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-800">WhatsApp</h1>
        </div>

        {erro && (
          <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
            {erro}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Envio de novidades</CardTitle>
            <CardDescription>
              O WhatsApp conectado aqui é o que envia as novidades aos clientes que confirmaram o número no cadastro
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {status?.estado === "conectado" && (
              <>
                <div className="bg-green-50 text-green-600 text-sm p-3 rounded-lg border border-green-200">
                  Conectado no número +{status.numero}
                </div>
                <button type="button" className="text-red-600 inline-flex shrink-0 items-center justify-center rounded-lg border bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-destructive/40 focus-visible:ring-3 focus-visible:ring-destructive/20 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 border-border bg-background hover:bg-muted text-destructive h-7 gap-1 px-3 cursor-pointer"
                  onClick={desconectar}
                >
                  Desconectar
                </button>
              </>
            )}
            {status?.estado === "aguardando_qr" && (
              <div className="flex flex-col items-center gap-4">
                <img src={status.qr} alt="QR code para conectar o WhatsApp" className="h-64 w-64 rounded-lg border border-gray-200" />
                <p className="max-w-md text-center text-sm text-gray-600">
                  No celular da empresa, abra o WhatsApp, toque em <strong>Dispositivos conectados</strong> e depois em{" "}
                  <strong>Conectar dispositivo</strong>, e aponte a câmera para este QR code
                </p>
              </div>
            )}
            {status?.estado === "desconectado" && (
              <p className="text-sm text-gray-500">Conectando ao WhatsApp…</p>
            )}
            {!status && !erro && <p className="text-sm text-gray-500">Carregando…</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
