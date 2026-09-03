import {BrowserRouter, Route, Routes} from 'react-router-dom';
import {CriarEvento} from '../Pages/Cliente/CriarEvento';
export function ClienteRoutes(){
    return(
        <Routes>
            {/*Criar header dps e implementar as outras páginas*/}
            <Route path="/" element={<CriarEvento />} />
        </Routes>
    )
}