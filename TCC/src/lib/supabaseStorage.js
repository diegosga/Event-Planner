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

// Sobe um arquivo para um bucket do Supabase Storage e devolve a URL
// pública. Usado pelo ComprovanteUpload em conjunto com a criação do
// Documento/Pagamento correspondente via API.
export async function uploadArquivoPublico({ token, bucket, pasta, file }) {
  const client = criarClienteStorage(token);
  const nomeArquivo = `${pasta}/${Date.now()}-${file.name}`;
  const { error } = await client.storage.from(bucket).upload(nomeArquivo, file, {
    contentType: file.type || undefined,
    upsert: true,
  });
  if (error) throw new Error(`Falha no upload: ${error.message}`);
  const { data } = client.storage.from(bucket).getPublicUrl(nomeArquivo);
  return data.publicUrl;
}
