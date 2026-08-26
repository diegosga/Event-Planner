import React from "react";
import { ShoppingBag, CalendarCheck } from "lucide-react";



export function HeaderEvento(valorTotal , qtdItens) {
  // Formata o número para moeda brasileira (R$)
  const valorFormatado = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valorTotal);

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        
        {/* Logo / Título */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500 text-white rounded-xl shadow-md shadow-amber-500/20">
            <CalendarCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800 leading-tight">
              Meu Evento
            </h1>
            <p className="text-xs text-slate-500 hidden sm:block">
              Monte o seu pacote personalizado
            </p>
          </div>
        </div>

        {/* Resumo do Carrinho & Valor Total */}
        <div className="flex items-center gap-4">
          
          {/* Badge de Itens / Ícone do Carrinho */}
          <div className="relative p-2.5 bg-slate-100 rounded-xl text-slate-700 flex items-center justify-center">
            <ShoppingBag className="w-5 h-5" />
            
            {qtdItens > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-amber-600 text-white text-[11px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center shadow-sm animate-pulse">
                {qtdItens > 99 ? "99+" : qtdItens}
              </span>
            )}
          </div>

          {/* Exibição do Valor Total */}
          <div className="flex flex-col text-right">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Total Estimado
            </span>
            <span className="text-xl sm:text-2xl font-extrabold text-amber-600 tracking-tight">
              {valorFormatado}
            </span>
          </div>

        </div>

      </div>
    </header>
  );
}