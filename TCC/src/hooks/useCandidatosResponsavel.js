import { useEffect, useState } from "react";
import { apiFetch } from "#lib/api.js";

export function useCandidatosResponsavel(token, ativo = true) {
  const [candidatos, setCandidatos] = useState([]);
  useEffect(() => {
    if (!ativo) return;
    apiFetch("/auth/organizacao/1", { token })
      .then((usuarios) => setCandidatos((usuarios || []).filter((u) => u.papel !== "CLIENTE")))
      .catch(() => setCandidatos([]));
  }, [ativo, token]);
  return candidatos;
}
