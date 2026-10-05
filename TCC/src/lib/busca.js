// Deixa o texto comparável na busca: sem acentos e em minúsculas
export function normalizar(texto) {
  return (texto ?? "")
    .toString()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

// Verdadeiro quando o termo buscado aparece em algum dos valores
export function correspondeBusca(termo, valores) {
  const t = normalizar(termo.trim());
  return !t || normalizar(valores.filter(Boolean).join(" ")).includes(t);
}
