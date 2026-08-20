// id Int @id @default(autoincrement())
//   foto String[]
//   nome String
//   preco Float
//   origem String //se é de terceiros ou não
//   quantidade Int?

export type ServDTO = {
    id?: number;
    qtd_bool: boolean;
    por_pessoa: boolean;
    origem:string;
    foto: string[];
    nome: string;
    preco: number;
    quantidade?: number;
}