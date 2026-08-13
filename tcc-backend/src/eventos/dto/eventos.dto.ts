// id Int @id @default(autoincrement())
//   nome String
//   data DateTime
//   qtd_pessoas Int
//   servico String
//   detalhes String
//   decoracao String
//   bebida String
//   valor Float
//   descricao String
export type EventosDTO = {
    id?: number;
    nome: string;
    data: Date;
    qtd_pessoas: number;
    servico: string[];
    detalhes: string;
    decoracao: string[];
    bebida: string[];
    valor: number;
    descricao: string;
}