export function normalizar(texto) {
  return (texto ?? "")
    .toString()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export function correspondeBusca(termo, valores) {
  const t = normalizar(termo.trim());
  return !t || normalizar(valores.filter(Boolean).join(" ")).includes(t);
}
