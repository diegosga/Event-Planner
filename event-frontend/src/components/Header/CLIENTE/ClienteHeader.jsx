import { AuthContext } from "#hooks/useAuth.jsx";
import logo from "../../../assets/logo.png";
import { useContext } from "react";
import { Link, Navigate, Outlet, useNavigate } from "react-router-dom";
export default function ClienteHeader() {

  const{logout, decoded, loading} = useContext(AuthContext);
  const navigate = useNavigate();
  if(!decoded) return <Navigate to="/" replace/>;

  return (

    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
        <nav className="w-full px-6 py-3 flex flex-wrap items-center gap-2">
          <img src={logo} alt="Event Planner" className="h-20 w-auto mr-4" />
          <Link
            to={`/encomendar-evento`}
            className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
           Encomendar Evento
          </Link>

          <Link
            to="/eventos"
            className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            Acompanhar Meus Eventos
          </Link>

          <Link
            to="/documentos"
            className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            Documentos
          </Link>
          <button onClick={()=>{
            logout();
            navigate("/");
            }
          }
          className="ml-auto px-4 py-2 text-sm font-medium text-red-500 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
          >Logout</button>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}