import { useEffect, useState } from "react";
import { apiFetch } from "#lib/api.js";

// Só funcionários da organização proprietária (id 1) podem ser designados
// como responsáveis por tarefas do cronograma — o backend aplica a mesma
// restrição em POST/PUT /tarefas.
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
