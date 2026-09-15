import { AuthContext } from "#hooks/useAuth.jsx";
import { useContext } from "react";
import { Link, Navigate, Outlet, useNavigate } from "react-router-dom";
export default function FornHeader() {

  const{logout, decoded, loading} = useContext(AuthContext);
  const navigate = useNavigate();
  if(!decoded) return <Navigate to="/" replace/>;
  
  const orgId = decoded.orgId;

  console.log(orgId)
  return (

    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
        <nav className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center gap-2">
          <Link
            to={`/registro-estoque/${orgId}`}
            className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            Controle de Estoque
          </Link>

          <Link
            to={`/cadastrar-servico/${orgId}`}
            className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            Cadastrar Serviço
          </Link>

          <Link
            to="/eventos"
            className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            Acompanhar Eventos
          </Link>
          <button onClick={()=>{
            logout();
            navigate("/");
            }
          }
          className="px-4 py-2 text-sm font-medium text-red-500 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >Logout</button>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}