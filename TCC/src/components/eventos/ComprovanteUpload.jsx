import { useState } from "react";

const FORMATOS_PADRAO = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
const EXTENSOES_PADRAO = [".png", ".jpg", ".jpeg", ".webp", ".pdf"];

function formatoValido(file, formatosAceitos) {
  if (formatosAceitos.includes(file.type)) return true;
  const nome = file.name.toLowerCase();
  return EXTENSOES_PADRAO.some((ext) => nome.endsWith(ext)) && formatosAceitos === FORMATOS_PADRAO;
}

// Componente padronizado de upload de comprovante, reutilizado por Cliente,
// Organizador, Administrador, Fornecedor e Funcionário. Faz validação de
// formato no client-side (com mensagem de erro inline, sem travar a tela)
// e delega o upload de fato para `onUpload(file)`, que cada tela injeta —
// normalmente subindo o arquivo pro Supabase Storage e retornando a URL
// pública/assinada, e então persistindo essa URL via API real (Documento
// ou Pagamento, conforme o contexto).
export function ComprovanteUpload({
  label = "Enviar comprovante",
  formatosAceitos = FORMATOS_PADRAO,
  accept = ".png,.jpg,.jpeg,.webp,.pdf",
  disabled = false,
  onUpload,
  onUploaded,
  className = "",
}) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const handleChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErro("");

    if (!formatoValido(file, formatosAceitos)) {
      setErro("Formato de arquivo inválido. Envie imagem (PNG/JPG/WEBP) ou PDF.");
      return;
    }

    setEnviando(true);
    try {
      const url = await onUpload(file);
      onUploaded?.(url, file);
    } catch (err) {
      setErro(err.message || "Falha ao enviar o comprovante.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className={className}>
      <label
        className={`inline-flex items-center gap-2 rounded-lg border border-black bg-white px-3 py-1.5 text-xs font-medium text-gray-800 transition-colors hover:bg-gray-100 ${
          disabled || enviando ? "cursor-not-allowed opacity-50" : "cursor-pointer"
        }`}
      >
        {enviando ? "Enviando..." : label}
        <input
          type="file"
          accept={accept}
          disabled={disabled || enviando}
          onChange={handleChange}
          className="hidden"
        />
      </label>
      {erro && <p className="mt-1 text-xs text-red-500">{erro}</p>}
    </div>
  );
}
