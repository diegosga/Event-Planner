import { Link, Outlet } from "react-router-dom";

export default function AdmHeader() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
        <nav className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center gap-2">
          <Link
            to="/registro-estoque"
            className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            Controle de Estoque
          </Link>
          <Link
            to="/organizacoes"
            className="px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-black rounded-lg hover:bg-gray-100 transition-colors"
          >
            Cadastrar Organização
          </Link>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}