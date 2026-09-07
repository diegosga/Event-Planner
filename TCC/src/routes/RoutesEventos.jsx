import {BrowserRouter, Route, Routes,Navigate, useLocation} from 'react-router-dom';
import {RegistroEstoque} from '../Pages/RegistroEstoque';
import {Organizacoes} from '../Pages/Organizacoes';
import { CriarEvento } from '../Pages/Cliente/CriarEvento'
import { Login } from '../Pages/Login'
import { CadastroCliente } from '../Pages/Cliente/CadastroCliente'
import { CadastroFuncionario } from '../Pages/CadastroFuncionario'
import AdmHeader from '../components/Header/ADM/AdmHeader';
import { AuthContext } from '#hooks/useAuth.jsx';
import { useContext } from 'react';
import NaoAutorizado from '@/Pages/NaoAutorizado';

function CustomRoute ({children, papel}){
    const {token, role, loading} =useContext(AuthContext);
    const location = useLocation();
    console.log(location.pathname)
    if(!token&& !loading){
    return <Navigate to= "login"/>
   }


   if(!role === papel) return <Navigate to="/nao-autorizado"/>
    
    return children;
}

export function RoutesEventos(){
    return(
        <BrowserRouter>
            <Routes>
                {/* Part em que divido o acesso dos adms dos demais*/}
            
                <Route element= {<AdmHeader/>}>
                <Route path="registro-estoque" element={
                    <CustomRoute roles={"ADMINISTRADOR"}>
                        
                        <RegistroEstoque />
                    </CustomRoute>
                    } />

                <Route path="organizacoes" element={
                    <CustomRoute roles={"ADMINISTRADOR"}>
                    
                    <Organizacoes />
                    </CustomRoute>} />
                </Route>

                <Route path="encomendar-evento" element={<CriarEvento />} />
                <Route path="cadastrar-funcionario" element={<CadastroFuncionario />} />
                <Route path="cadastrar-cliente" element={<CadastroCliente />} />
                
                <Route path="organizacoes" element={<Organizacoes />} />
                <Route path="login" element={
                    <Login />} />
                <Route path = "*" element={<NaoAutorizado/>}/>
           
            </Routes>
        </BrowserRouter>
    )
}
