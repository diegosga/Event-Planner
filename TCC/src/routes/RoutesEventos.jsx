import {BrowserRouter, Route, Routes,Navigate, useLocation, useNavigate} from 'react-router-dom';
import {RegistroEstoque} from '../Pages/RegistroEstoque';
import {Organizacoes} from '../Pages/Organizacoes';
import { CriarEvento } from '../Pages/Cliente/CriarEvento'
import { Login } from '../Pages/Login'
import { CadastroCliente } from '../Pages/Cliente/CadastroCliente'
import { CadastroFuncionario } from '../Pages/CadastroFuncionario'
import { CadastroServico } from '../Pages/CadastroServico'
import AdmHeader from '../components/Header/ADM/AdmHeader';
import { AuthContext } from '#hooks/useAuth.jsx';
import { useContext } from 'react';
import NaoAutorizado from '@/Pages/NaoAutorizado';
import FornHeader from '#components/Header/FORNECEDOR/FornHeader.jsx';

function CustomRoute ({children, papel}){
    const nav = useNavigate();
    const {token, role, loading} =useContext(AuthContext);
    const location = useLocation();
    console.log(!token&& !loading&& role!=papel);
    if(!token&& !loading&& role!=papel){
    nav("/login");
   }
    
    return children;
}

export function RoutesEventos(){
    return(
        <BrowserRouter>
            <Routes>
                {/* Part em que divido o acesso dos adms dos demais*/}
            
            <Route element= {<AdmHeader/>}>
                <Route path="registro-estoque/1" element={
                    <CustomRoute papel={"ADMINISTRADOR"}>
                        
                        <RegistroEstoque />
                    </CustomRoute>
                    } />

                <Route path="organizacoes" element={
                    <CustomRoute papel={"ADMINISTRADOR"}>
                    
                    <Organizacoes />
                    </CustomRoute>} />
                    
                    <Route path="cadastrar-funcionario" element={
                    <CustomRoute papel = {"ADMINISTRADOR"}>
                    <CadastroFuncionario />
                    </CustomRoute>
                    } />

                    <Route path="cadastrar-servico/1" element={
                    <CustomRoute papel = {"ADMINISTRADOR"}>
                    <CadastroServico />
                    </CustomRoute>
                    } />
                </Route>

                {/*FORNECEDOR */}
                <Route element= {<FornHeader/>}>
                <Route path="registro-estoque/:orgIdUrl" element={
                    <CustomRoute papel={"FORNECEDOR"}>
                        
                        <RegistroEstoque />
                    </CustomRoute>
                    } />
                
                <Route path="cadastrar-servico/:orgIdUrl" element={
                    <CustomRoute papel = {"FORNECEDOR"}>
                    <CadastroServico />
                    </CustomRoute>
                    } />
                
                
                </Route>



                <Route path="encomendar-evento" element={
                    <CustomRoute papel ={"CLIENTE"}>
                    <CriarEvento />
                    </CustomRoute>
                    
                    } />
                
                <Route path="cadastrar-cliente" element={
                    <CustomRoute>
                        <CadastroCliente />
                        </CustomRoute>
                    } />

                <Route path="registro-estoque/:OrgIdUrl" element={
                    <CustomRoute papel={"FORNECEDOR"}>
                        
                        <RegistroEstoque />
                    </CustomRoute>
                    } />
                
                <Route path="login" element={
                    <Login />} />
                <Route path = "*" element={<NaoAutorizado/>}/>
           
            </Routes>
        </BrowserRouter>
    )
}
