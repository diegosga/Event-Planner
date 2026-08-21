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

type dec_bebida = {
    nome: string;
    quantidade: number;
    valor_total: number;
    notas: string;
}

type servico = {
    nome: string;
    quantidade: number;
    valor_total: number;
    origem: string;
}
export type EventosDTO = {
    id?: number;
    nome: string;
    documento:string;
    data: Date;
    qtd_pessoas: number;
    servico: servico[];
    detalhes: string;
    decoracao: dec_bebida[];
    bebida: dec_bebida[];
    valor: number;
    forma_pagamento:string;
    parcelas?:number;
    descricao: string;
}