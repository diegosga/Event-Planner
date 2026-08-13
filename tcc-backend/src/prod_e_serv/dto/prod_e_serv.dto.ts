//  id Int @id @default(autoincrement())
//   tipo String
//   foto String
//   nome String
//   preco Float
//   quantidade Int?

export type ProdEServDTO = {
    id?: number;
    tipo: string;
    foto: string[];
    nome: string;
    preco: number;
    quantidade?: number;
}