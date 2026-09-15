export const API_URL = "http://localhost:3000";

// Wrapper fino sobre fetch, usado pelas telas de acompanhamento de eventos.
// Mantém o mesmo padrão (Authorization: token cru, sem "Bearer ") já usado
// no restante do projeto (CriarEvento.jsx, RegistroEstoque.jsx etc.).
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
    const text = await resp.text().catch(() => "");
    throw new Error(text || `Erro na requisição: ${path}`);
  }
  const contentType = resp.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  return resp.json();
}
