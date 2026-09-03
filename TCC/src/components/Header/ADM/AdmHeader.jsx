import { Link } from "react-router-dom";
export default function AdmHeader(){
    return(
        <div className="header">
            <Link to ='/'>Controle de Estoque</Link>
            <Link to = '/organizacoes'>Cadastrar Organização</Link>
            
        </div>
    )
}