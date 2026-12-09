import { Search } from "lucide-react";

export function CampoBusca({ valor, onChange, placeholder }) {
  return (
    <div className="relative">
      {valor === "" && <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />}
      <input
        type="search"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-3 pr-9 text-sm focus:border-slate-500 focus:outline-none"
      />
    </div>
  );
}
