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
import AdmHeader from '../components/Header/ADM/AdmHeader';
import { AuthContext } from '#hooks/useAuth.jsx';
import { useContext } from 'react';
import NaoAutorizado from '@/Pages/NaoAutorizado';
import FornHeader from '#components/Header/FORNECEDOR/FornHeader.jsx';
import ClienteHeader from '#components/Header/CLIENTE/ClienteHeader.jsx';
import FuncionarioHeader from '#components/Header/FUNCIONARIO/FuncionarioHeader.jsx';
function CustomRoute ({children, papel}){
    const {token, role, loading} =useContext(AuthContext);
    if(loading) return null;
    const papeisPermitidos = Array.isArray(papel) ? papel : papel ? [papel] : null;
    if(!token || (papeisPermitidos && !papeisPermitidos.includes(role))){
        return <Navigate to="/" replace/>
    }
    return children;
}

// "/eventos" é compartilhado por vários cargos, então o header exibido
// depende do cargo logado em vez de ficar preso a uma única rota pai.
function EventosLayout(){
    const {role} = useContext(AuthContext);
    if(role==="ADMINISTRADOR") return <AdmHeader/>;
    if(role==="FORNECEDOR") return <FornHeader/>;
    if(role==="CLIENTE") return <ClienteHeader/>;
    if(role==="FUNCIONARIO") return <FuncionarioHeader/>;
    return <Outlet/>;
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


                <Route element= {<ClienteHeader/>}>
                <Route path="encomendar-evento" element={
                    <CustomRoute papel ={"CLIENTE"}>
                    <CriarEvento />
                    </CustomRoute>
                    } />
                </Route>

                {/* Acompanhar eventos: uma única rota compartilhada por vários
                    cargos. O EventosLayout escolhe o header certo de acordo com o cargo logado — a
                    própria página decide o que mostrar/editar com base no
                    cargo (decoded.cargo) e no id (decoded.sub) do token. */}
                <Route element={<EventosLayout/>}>
                <Route path="eventos" element={
                    <CustomRoute papel={["ADMINISTRADOR","CLIENTE","FORNECEDOR", "FUNCIONARIO"]}>
                    <ListaEventos />
                    </CustomRoute>
                    } />

                <Route path="eventos/:id" element={
                    <CustomRoute papel={["ADMINISTRADOR","CLIENTE","FORNECEDOR", "FUNCIONARIO"]}>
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
