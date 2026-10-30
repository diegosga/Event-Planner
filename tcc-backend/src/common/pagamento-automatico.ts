import { Prisma } from '@prisma/client';
import dayjs from 'dayjs';
import { PrismaService } from 'src/prisma/prisma.service';
import { ehDevolucao } from './aditivo';

export interface ParcelaDescrita {
    eventoId: number;
    descricao?: string | null;
    numeroParcela?: number | null;
    totalParcelas?: number | null;
    valor: number;
}

export function descreverParcela(p: ParcelaDescrita) {
    const parcela = p.numeroParcela ? `parcela ${p.numeroParcela}${p.totalParcelas ? `/${p.totalParcelas}` : ''}` : null;
    return [p.descricao && `"${p.descricao}"`, parcela, `R$ ${Number(p.valor).toFixed(2)}`].filter(Boolean).join(', ');
}

function parseVencimento(vencimento: string | null) {
    if (!vencimento) return null;
    const [dia, mes, ano] = vencimento.includes('/')
        ? vencimento.split('/').map(Number)
        : vencimento.split('-').map(Number).reverse();
    const data = dayjs(new Date(ano, mes - 1, dia));
    return data.isValid() ? data : null;
}

// Parcelas em pagamento automático são cobradas no cartão quando chega o dia do vencimento.
// Roda antes das leituras de pagamentos, como a finalização automática dos eventos.
export async function quitarPagamentosAutomaticos(prisma: PrismaService, where: Prisma.PagamentoWhereInput = {}) {
    const agendados = await prisma.pagamento.findMany({
        where: { ...where, status: 'PAGAMENTO_AUTOMATICO' },
        include: { evento: { select: { status: true, clienteId: true } } },
    });
    const hoje = dayjs().startOf('day');
    const vencidos = agendados.filter((p) => {
        const vencimento = parseVencimento(p.vencimento);
        return vencimento !== null && !vencimento.isAfter(hoje);
    });
    if (vencidos.length === 0) return;

    const criadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
    await prisma.$transaction(
        vencidos.flatMap((p) => [
            prisma.pagamento.update({
                where: { id: p.id },
                data: {
                    status: 'PAGO',
                    dataPagamento: parseVencimento(p.vencimento)!.format('DD/MM/YYYY'),
                    prorrogacaoSolicitada: false,
                },
            }),
            prisma.historicoEvento.create({
                data: {
                    eventoId: p.eventoId,
                    // A devolução sai do cartão do administrador que a agendou; as demais, do cartão do cliente.
                    usuarioId: ehDevolucao(p) ? (p.registradoPorId ?? p.evento.clienteId) : p.evento.clienteId,
                    statusNovo: p.evento.status,
                    observacao: `Status do pagamento ${descreverParcela(p).replace(/;/g, ',')}: Pagamento automático → Pago (${
                        ehDevolucao(p) ? 'pago ao cliente no cartão da organização no vencimento' : 'cobrado no cartão no vencimento'
                    })`,
                    criadoEm,
                },
            }),
        ]),
    );
}
