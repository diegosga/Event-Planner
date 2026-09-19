import { createClient } from "@supabase/supabase-js";

// Cliente do Supabase Storage compartilhado pelas telas de eventos
// (comprovantes de pagamento/documento). Se um token JWT da aplicação for
// passado, ele é enviado como Authorization — mesmo padrão usado em
// CriarEvento.jsx para o upload do contrato.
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

