// Permissão de acesso do colaborador (o `papel` no banco) e o nome mostrado na tela.
export const PERMISSOES = [
  { value: "ADMINISTRADOR", label: "Administrador" },
  { value: "FORNECEDOR", label: "Controle do estoque e serviços próprios" },
  { value: "FUNCIONARIO", label: "Cargo simbólico" },
];

export const nomePermissao = (papel) => PERMISSOES.find((p) => p.value === papel)?.label ?? papel;

// O cargo digitado no cadastro (ex.: Garçom); sem cargo, mostra o nome da permissão.
export const cargoOuPermissao = (usuario) => usuario?.cargo?.trim() || nomePermissao(usuario?.papel);
