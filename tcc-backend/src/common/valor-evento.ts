import { PrismaService } from 'src/prisma/prisma.service';

export const DESCRICAO_DESPESAS_INICIAIS = 'Despesas iniciais do evento';

// Enquanto o evento está em rascunho, o valor acompanha os itens: recalcula o valorProposto
// pela soma dos itens e redistribui esse total entre as parcelas de "Despesas iniciais do evento".
// A última parcela absorve a diferença de arredondamento para a soma bater com o total.
export async function recalcularValorEvento(prisma: PrismaService, eventoId: number) {
    const evento = await prisma.evento.findUnique({ where: { id: eventoId }, select: { status: true } });
    if (evento?.status !== 'RASCUNHO') return undefined;

    const { _sum } = await prisma.itemEvento.aggregate({ where: { eventoId }, _sum: { total: true } });
    const total = Number((_sum.total ?? 0).toFixed(2));
    const parcelas = await prisma.pagamento.findMany({
        where: { eventoId, descricao: DESCRICAO_DESPESAS_INICIAIS },
        orderBy: { numeroParcela: 'asc' },
        select: { id: true },
    });
    const valorParcela = parcelas.length > 0 ? Math.floor((total / parcelas.length) * 100) / 100 : 0;
    const valorUltima = Number((total - valorParcela * (parcelas.length - 1)).toFixed(2));

    await prisma.$transaction([
        prisma.evento.update({ where: { id: eventoId }, data: { valorProposto: total } }),
        ...parcelas.map((p, i) =>
            prisma.pagamento.update({
                where: { id: p.id },
                data: { valor: i === parcelas.length - 1 ? valorUltima : valorParcela },
            }),
        ),
    ]);
    return total;
}
