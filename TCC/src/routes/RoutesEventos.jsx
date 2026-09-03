import {BrowserRouter, Route, Routes} from 'react-router-dom';
import {RegistroEstoque} from '../Pages/RegistroEstoque';
import {Organizacoes} from '../Pages/Organizacoes';
import { CriarEvento } from '../Pages/Cliente/CriarEvento'
import { Login } from '../Pages/Login'
import { CadastroCliente } from '../Pages/Cliente/CadastroCliente'
import { CadastroFuncionario } from '../Pages/CadastroFuncionario'
import AdmHeader from '../components/Header/ADM/AdmHeader';

export function RoutesEventos(){
    return(
        <BrowserRouter>
            <Routes>
                {/* Part em que divido o acesso dos adms dos demais*/}
                <Route element={<AdmHeader />}>

                <Route path="registro-estoque" element={<RegistroEstoque />} />
                <Route path="organizacoes" element={<Organizacoes />} />
                </Route>

                <Route path="encomendar-evento" element={<CriarEvento />} />
                <Route path="cadastrar-funcionario" element={<CadastroFuncionario />} />
                <Route path="cadastrar-cliente" element={<CadastroCliente />} />
                
                <Route path="organizacoes" element={<Organizacoes />} />
                <Route path="login" element={<Login />} />
            </Routes>
        </BrowserRouter>
    )
}
