import { Link, Outlet } from "react-router-dom";

export default function AdmHeader(){
    return(
        <div className="header">
            <Link to ='/registro-estoque'>Controle de Estoque</Link>
            <Link to = '/organizacoes'>Cadastrar Organização</Link>
            <main>
                <Outlet /> 
            </main>
        </div>
    )
}