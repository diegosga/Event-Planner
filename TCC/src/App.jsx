import { Routes, Route } from 'react-router-dom'
import { CriarEvento } from './Pages/Cliente/CriarEvento'
import { Login } from './Pages/Login'
import { CadastroCliente } from './Pages/Cliente/CadastroCliente'
import { CadastroFuncionario } from './Pages/CadastroFuncionario'
import { Organizacoes } from './Pages/Organizacoes'
import { RegistroEstoque } from './Pages/RegistroEstoque'
import { AdmRoutes } from './routes/AdmRoutes'

function App() {
  const [user,setUser] = useState(null);
  useEffect(()=>{
    const token = localStorage.getItem("token");
    if(token){
      const payload = jwtDecode(token);
      setUser(payload);
    }else{
      return <Login />
    }
  },[]);

  if(user?.cargo === "ADMINISTRADOR") return <AdmRoutes/>
  if(user?.cargo === "CLIENTE") return <ClienteRoutes/>


  return (
  <></>  
  )
}

export default App
