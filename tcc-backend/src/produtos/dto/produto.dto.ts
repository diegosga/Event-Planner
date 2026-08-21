// model produtos{
//   id Int @id @default(autoincrement())
//   foto String
//   nome String
//   quantidade Int?
//   @@map("prod")
// }
export type ProdutoDTO = {
    id?: number;
    foto: string[];
    decoracaoBool:boolean;
    nome: string;
    preco:number;
    quantidade?: number;
}