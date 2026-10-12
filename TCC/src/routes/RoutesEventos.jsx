import {BrowserRouter, Route, Routes,Navigate, Outlet} from 'react-router-dom';
import {RegistroEstoque} from '../Pages/RegistroEstoque';
import {Organizacoes} from '../Pages/Organizacoes';
import { CriarEvento } from '../Pages/Cliente/CriarEvento'
import { ListaEventos } from '../Pages/Eventos/ListaEventos'
import { DetalheEvento } from '../Pages/Eventos/DetalheEvento'
import { MeusDocumentos } from '../Pages/Documentos/MeusDocumentos'
import { Login } from '../Pages/Login'
import { CadastroCliente } from '../Pages/Cliente/CadastroCliente'
import { CadastroFuncionario } from '../Pages/CadastroFuncionario'
import { CadastroServico } from '../Pages/CadastroServico'
import { Whatsapp } from '../Pages/Whatsapp'
import AdmHeader from '../components/Header/ADM/AdmHeader';
import { AuthContext } from '#hooks/useAuth.jsx';
import { useContext } from 'react';
import NaoAutorizado from '@/Pages/NaoAutorizado';
import FornHeader from '#components/Header/FORNECEDOR/FornHeader.jsx';
import ClienteHeader from '#components/Header/CLIENTE/ClienteHeader.jsx';
function CustomRoute ({children, papel}){
    const {token, role, loading} =useContext(AuthContext);
    if(loading) return null;
    const papeisPermitidos = Array.isArray(papel) ? papel : papel ? [papel] : null;
    if(!token || (papeisPermitidos && !papeisPermitidos.includes(role))){
        return <Navigate to="/" replace/>
    }
    return children;
}

function EventosLayout(){
    const {role} = useContext(AuthContext);
    if(role==="ADMINISTRADOR") return <AdmHeader/>;
    if(role==="FORNECEDOR") return <FornHeader/>;
    if(role==="CLIENTE") return <ClienteHeader/>;
    return <Outlet/>;
}

export function RoutesEventos(){
    return(
        <BrowserRouter>
            <Routes>
            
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

                    <Route path="whatsapp" element={
                    <CustomRoute papel = {"ADMINISTRADOR"}>
                    <Whatsapp />
                    </CustomRoute>
                    } />
                   
                    

                </Route>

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


                <Route element= {<ClienteHeader/>}>
                <Route path="encomendar-evento" element={
                    <CustomRoute papel ={"CLIENTE"}>
                    <CriarEvento />
                    </CustomRoute>
                    } />
                </Route>

                <Route element={<EventosLayout/>}>
                <Route path="eventos" element={
                    <CustomRoute papel={["ADMINISTRADOR","CLIENTE","FORNECEDOR"]}>
                    <ListaEventos />
                    </CustomRoute>
                    } />

                <Route path="eventos/:id" element={
                    <CustomRoute papel={["ADMINISTRADOR","CLIENTE","FORNECEDOR"]}>
                    <DetalheEvento />
                    </CustomRoute>
                    } />

                <Route path="documentos" element={
                    <CustomRoute papel={["ADMINISTRADOR","CLIENTE"]}>
                    <MeusDocumentos />
                    </CustomRoute>
                    } />
                </Route>

                <Route path="cadastrar-cliente" element={
                        <CadastroCliente />
                    } />

                <Route path="registro-estoque/:OrgIdUrl" element={
                    <CustomRoute papel={"FORNECEDOR"}>
                        
                        <RegistroEstoque />
                    </CustomRoute>
                    } />
                
                <Route path="/" element={
                    <Login />} />
                <Route path = "*" element={<NaoAutorizado/>}/>
           
            </Routes>
        </BrowserRouter>
    )
}
