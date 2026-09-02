import { Routes, Route } from 'react-router-dom'
import { CriarEvento } from './Pages/Cliente/CriarEvento'
import { Login } from './Pages/Login'
import { CadastroCliente } from './Pages/Cliente/CadastroCliente'
import { CadastroFuncionario } from './Pages/CadastroFuncionario'
import { Organizacoes } from './Pages/Organizacoes'

function App() {
  return (
    <Routes>
      <Route path="/" element={<CriarEvento />} />
      <Route path="/login" element={<Login />} />
      <Route path="/cadastro-cliente" element={<CadastroCliente />} />
      <Route path="/cadastro-funcionario" element={<CadastroFuncionario />} />
      <Route path="/organizacoes" element={<Organizacoes />} />
    </Routes>
  )
}

export default App
