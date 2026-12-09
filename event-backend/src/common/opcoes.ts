export type OpcaoServico = {
    nome: string;
    descricao?: string;
    fotoUrl?: string | null;
};

const ehObjeto = (valor: unknown): valor is Record<string, unknown> =>
    typeof valor === 'object' && valor !== null && !Array.isArray(valor);

export function normalizarOpcoes(lista: unknown): OpcaoServico[] {
    if (!Array.isArray(lista)) return [];
    const vistas = new Set<string>();
    const opcoes: OpcaoServico[] = [];
    for (const item of lista) {
        if (!ehObjeto(item) || typeof item.nome !== 'string') continue;
        const nome = item.nome.trim();
        if (!nome || vistas.has(nome.toLowerCase())) continue;
        vistas.add(nome.toLowerCase());
        opcoes.push({
            nome,
            descricao: typeof item.descricao === 'string' ? item.descricao.trim() : '',
            fotoUrl: typeof item.fotoUrl === 'string' && item.fotoUrl ? item.fotoUrl : null,
        });
    }
    return opcoes;
}

export function opcoesEscolhidas(doServico: unknown, escolhidas: unknown): OpcaoServico[] {
    if (!Array.isArray(escolhidas)) return [];
    const nomes = new Set(
        escolhidas
            .map((e) => (typeof e === 'string' ? e : ehObjeto(e) ? e.nome : null))
            .filter((nome): nome is string => typeof nome === 'string')
            .map((nome) => nome.trim().toLowerCase()),
    );
    return normalizarOpcoes(doServico).filter((opcao) => nomes.has(opcao.nome.toLowerCase()));
}

export type SolicitacaoOpcao = {
    nome: string;
    descricao: string;
    fotoUrl: string | null;
    status: 'PENDENTE' | 'APROVADA';
    solicitadaEm: string;
};

export function lerSolicitacoes(lista: unknown): SolicitacaoOpcao[] {
    if (!Array.isArray(lista)) return [];
    return lista.filter(ehObjeto).flatMap((s) =>
        typeof s.nome === 'string' && s.nome.trim()
            ? [
                  {
                      nome: s.nome.trim(),
                      descricao: typeof s.descricao === 'string' ? s.descricao : '',
                      fotoUrl: typeof s.fotoUrl === 'string' && s.fotoUrl ? s.fotoUrl : null,
                      status: s.status === 'APROVADA' ? ('APROVADA' as const) : ('PENDENTE' as const),
                      solicitadaEm: typeof s.solicitadaEm === 'string' ? s.solicitadaEm : '',
                  },
              ]
            : [],
    );
}

export function catalogoDoItem(item: { servico?: { opcoes: unknown } | null; opcoesSolicitadas: unknown }) {
    const aprovadas = lerSolicitacoes(item.opcoesSolicitadas)
        .filter((s) => s.status === 'APROVADA')
        .map((s) => ({ nome: s.nome, descricao: s.descricao, fotoUrl: s.fotoUrl }));
    return normalizarOpcoes([...normalizarOpcoes(item.servico?.opcoes), ...aprovadas]);
}

export const mesmoNome = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function novosPedidosDeOpcao(doServico: unknown, pedidos: unknown, agora: string): SolicitacaoOpcao[] {
    if (!Array.isArray(pedidos)) return [];
    const vistos = new Set(normalizarOpcoes(doServico).map((o) => o.nome.toLowerCase()));
    const lista: SolicitacaoOpcao[] = [];
    for (const pedido of pedidos) {
        if (!ehObjeto(pedido) || typeof pedido.nome !== 'string') continue;
        const nome = pedido.nome.trim();
        if (nome.length < 2 || nome.length > 100 || vistos.has(nome.toLowerCase())) continue;
        vistos.add(nome.toLowerCase());
        lista.push({
            nome,
            descricao: typeof pedido.descricao === 'string' ? pedido.descricao.trim() : '',
            fotoUrl: null,
            status: 'PENDENTE',
            solicitadaEm: agora,
        });
    }
    return lista;
}
