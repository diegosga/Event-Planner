import {BrowserRouter, Route, Routes} from 'react-router-dom';
import {AdmHeader} from '../components/Header/ADM/AdmHeader';
import {RegistroEstoque} from '../Pages/RegistroEstoque';
import {Organizacoes} from '../Pages/Organizacoes';

export function AdmRoutes(){
    return(
        <Routes>
            <AdmHeader />
            <Route path="/" element={<RegistroEstoque />} />
            <Route path="/organizacoes" element={<Organizacoes />} />
        </Routes>
    )
}