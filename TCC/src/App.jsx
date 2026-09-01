import { Routes, Route } from 'react-router-dom'
import { CriarEvento } from './Pages/CriarEvento'
import { Login } from './Pages/Login'
import { CadastroCliente } from './Pages/CadastroCliente'
import { CadastroFuncionario } from './Pages/CadastroFuncionario'

function App() {
  return (
    <Routes>
      <Route path="/" element={<CriarEvento />} />
      <Route path="/login" element={<Login />} />
      <Route path="/cadastro-cliente" element={<CadastroCliente />} />
      <Route path="/cadastro-funcionario" element={<CadastroFuncionario />} />
    </Routes>
  )
}

export default App
