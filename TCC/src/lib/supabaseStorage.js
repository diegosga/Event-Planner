import { createClient } from "@supabase/supabase-js";

export function criarClienteStorage(token) {
  return createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_ANON_KEY,
    token ? { global: { headers: { Authorization: token } } } : undefined
  );
}

export function detectarTipoDoTexto(texto) {
  const textoLimpo = texto.trim();
  if (
    textoLimpo.toLowerCase().startsWith('<!doctype html') || 
    textoLimpo.toLowerCase().startsWith('<html') ||
    textoLimpo.toLowerCase().startsWith('<div')
  ) {
    return { tipo: 'text/html', extensao: 'html' };
  }

  if (textoLimpo.startsWith('%PDF-') || textoLimpo.includes('%PDF-')) {
    return { tipo: 'application/pdf', extensao: 'pdf' };
  }
}

function detectarTipoDosBytes(bytes) {
  const comeca = (...assinatura) => assinatura.every((b, i) => bytes[i] === b);
  if (comeca(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (comeca(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (comeca(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  const inicio = new TextDecoder("latin1").decode(bytes.slice(0, 1024));
  if (inicio.includes("%PDF-")) return "application/pdf";
  if (detectarTipoDoTexto(inicio)?.tipo === "text/html") return "text/html;charset=utf-8";
  return undefined;
}

export async function abrirArquivoComoBlob(url) {
  const aba = window.open("", "_blank");
  try {
    const resposta = await fetch(url);
    if (!resposta.ok) throw new Error(`Falha ao baixar o arquivo (${resposta.status})`);
    const bytes = new Uint8Array(await resposta.arrayBuffer());
    const tipo =
      detectarTipoDosBytes(bytes) ?? resposta.headers.get("content-type") ?? "application/octet-stream";
    const urlBlob = URL.createObjectURL(new Blob([bytes], { type: tipo }));
    if (aba) aba.location.href = urlBlob;
    else window.open(urlBlob, "_blank");
    setTimeout(() => URL.revokeObjectURL(urlBlob), 60_000);
  } catch (err) {
    aba?.close();
    throw err;
  }
}

export async function uploadArquivoPublico({ token, bucket, pasta, arquivo }) {
  const client = criarClienteStorage(token);
  let tipo;
  let extensao;
  let file = arquivo;
  if(arquivo.type===undefined){
  tipo =detectarTipoDoTexto(arquivo).tipo;
  extensao = detectarTipoDoTexto(arquivo).extensao;
  file = new Blob([arquivo], {type : tipo});
  console.log(arquivo.type);
}
  const nomeArquivo = `${pasta}/${Date.now()}.${extensao}`;
  const { error } = await client.storage.from(bucket).upload(nomeArquivo, file, {
    contentType: tipo|| undefined,
    cacheControl: '3600',
    upsert: true,
  });
  console.log(nomeArquivo);
  if (error) throw new Error(`Falha no upload: ${error.message}`);
  const { data } = await client.storage.from(bucket).createSignedUrl(nomeArquivo,30 * 24 * 60 * 60,{
    download:false
  });
  return data.signedUrl;
}

