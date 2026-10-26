// Item de serviço cadastrado sem preço ("a combinar") que ainda não teve o valor definido pelo administrador.
export const precoACombinar = (item) =>
  item?.servico ? item.servico.precoBase == null && !Number(item?.precoUnitario) : false;
