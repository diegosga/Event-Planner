export const PERMISSOES = [
  { value: "ADMINISTRADOR", label: "Administrador" },
  { value: "FORNECEDOR", label: "Controle do estoque e serviços próprios" },
  { value: "FUNCIONARIO", label: "Cargo simbólico" },
];

export const nomePermissao = (papel) => PERMISSOES.find((p) => p.value === papel)?.label ?? papel;

export const cargoOuPermissao = (usuario) => usuario?.cargo?.trim() || nomePermissao(usuario?.papel);
