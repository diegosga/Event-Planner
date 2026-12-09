export const precoACombinar = (item) =>
  item?.servico ? item.servico.precoBase == null && !Number(item?.precoUnitario) : false;
