export const API_URL = "http://localhost:3000";

// Extrai só a mensagem legível de um corpo de erro do backend
// (ex.: {"message":"...","error":"Bad Request","statusCode":400}).
export function extrairMensagem(texto, padrao = "Ocorreu um erro inesperado") {
  if (!texto) return padrao;
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    return texto;
  }
  const msg = dados?.message ?? dados?.error;
  if (Array.isArray(msg)) return msg.join("; ") || padrao;
  if (typeof msg === "string" && msg) return msg;
  return padrao;
}

export async function lerMensagemErro(response, padrao) {
  const texto = await response.text().catch(() => "");
  return extrairMensagem(texto, padrao);
}

export async function apiFetch(path, { token, method = "GET", body } = {}) {
  const resp = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!resp.ok) {
    throw new Error(await lerMensagemErro(resp, `Erro na requisição: ${path}`));
  }
  const contentType = resp.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  return resp.json();
}
