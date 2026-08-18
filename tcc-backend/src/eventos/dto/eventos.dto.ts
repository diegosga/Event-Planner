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

type decoracao = {
    nome: string;
    quantidade: number;
    detalhes: string;
}
export type EventosDTO = {
    id?: number;
    nome: string;
    documento:string;
    data: Date;
    qtd_pessoas: number;
    servico: string[];
    detalhes: string;
    decoracao: decoracao[];
    bebida: string[];
    valor: number;
    descricao: string;
}