import { useState } from "react";

const FORMATOS_PADRAO = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
const EXTENSOES_PADRAO = [".png", ".jpg", ".jpeg", ".webp", ".pdf"];

function formatoValido(file, formatosAceitos) {
  if (formatosAceitos.includes(file.type)) return true;
  const nome = file.name.toLowerCase();
  return EXTENSOES_PADRAO.some((ext) => nome.endsWith(ext)) && formatosAceitos === FORMATOS_PADRAO;
}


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
        className={`flex w-full items-center justify-center whitespace-nowrap px-2.5 py-0.5 text-center text-xs leading-6 rounded-lg border border-black bg-white  text-gray-800 transition-colors hover:bg-gray-100 ${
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
