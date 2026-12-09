import { Aditivo, Prisma, StatusEvento, StatusPagamento } from '@prisma/client';
import dayjs from 'dayjs';
import { PrismaService } from 'src/prisma/prisma.service';

export const STATUS_ACEITAM_ADITIVO: StatusEvento[] = [
    StatusEvento.CONTRATADO,
    StatusEvento.EM_PLANEJAMENTO,
    StatusEvento.EM_EXECUCAO,
];

export const TIPO_DOCUMENTO_ADITIVO = 'Aditivo do contrato';
export const TIPO_DOCUMENTO_ADITIVO_ASSINADO = 'Aditivo assinado';

export const descricaoAditivo = (numero: number) => `Aditivo nº ${numero}`;

export const MSG_ADITIVO_ASSINADO_PARCELAS = 'Cancele o envio do aditivo assinado para alterar as parcelas.';

export const UNIDADE_AJUSTE_DE_PARCELA = 'ajuste de parcela';
export const ehAjusteDeParcela = (item: { unidade: string | null }) => item.unidade === UNIDADE_AJUSTE_DE_PARCELA;
export const ehItemDeParcela = ehAjusteDeParcela;
export const marcaDaParcela = (pagamentoId: number) => `[pagamento nº ${pagamentoId}]`;
export function parcelaDoAjuste(item: { descricao: string }): number | null {
    const achado = /\[pagamento nº (\d+)\]\s*$/.exec(item.descricao);
    return achado ? Number(achado[1]) : null;
}

export interface DadosDoItemDeParcela {
    valorDe?: number;
    valorPara?: number;
    vencimentoDe?: string;
    vencimentoPara?: string;
    justificativaCliente?: string;
    justificativaOrganizacao?: string;
}

const dinheiroDoItem = (n: number) => `R$ ${n.toFixed(2)}`;

export function descreverItemDeParcela(dados: DadosDoItemDeParcela, marca: string): string {
    return [
        dados.valorDe !== undefined && dados.valorPara !== undefined
            ? `Valor: ${dinheiroDoItem(dados.valorDe)} → ${dinheiroDoItem(dados.valorPara)}.`
            : null,
        dados.vencimentoDe && dados.vencimentoPara ? `Vencimento: ${dados.vencimentoDe} → ${dados.vencimentoPara}.` : null,
        dados.justificativaCliente ? `Justificativa do cliente: “${dados.justificativaCliente}”.` : null,
        dados.justificativaOrganizacao ? `Justificativa da organização: “${dados.justificativaOrganizacao}”.` : null,
        marca,
    ]
        .filter(Boolean)
        .join(' ');
}

const PADRAO_DO_ITEM_DE_PARCELA =
    /^(?:Valor: R\$ (-?\d+(?:\.\d+)?) → R\$ (-?\d+(?:\.\d+)?)\. )?(?:Vencimento: (\S+) → (\S+)\. )?(?:Justificativa do cliente: “([^”]*)”\. )?(?:Justificativa da organização: “([^”]*)”\. )?\[pagamento nº \d+\]\s*$/;

export function lerItemDeParcela(item: { descricao: string }): DadosDoItemDeParcela {
    const achado = PADRAO_DO_ITEM_DE_PARCELA.exec(item.descricao);
    if (!achado) return {};
    const [, valorDe, valorPara, vencimentoDe, vencimentoPara, justificativaCliente, justificativaOrganizacao] = achado;
    return {
        ...(valorDe !== undefined ? { valorDe: Number(valorDe), valorPara: Number(valorPara) } : {}),
        ...(vencimentoDe !== undefined ? { vencimentoDe, vencimentoPara } : {}),
        ...(justificativaCliente !== undefined ? { justificativaCliente } : {}),
        ...(justificativaOrganizacao !== undefined ? { justificativaOrganizacao } : {}),
    };
}

export const DESCRICAO_DEVOLUCAO = 'Devolução ao cliente';
export const ehDevolucao = (pagamento: { descricao: string | null }) => pagamento.descricao === DESCRICAO_DEVOLUCAO;

export function dividirEmParcelas(total: number, quantidade: number) {
    const valorParcela = Math.floor((total / quantidade) * 100) / 100;
    const valorUltima = Number((total - valorParcela * (quantidade - 1)).toFixed(2));
    return Array.from({ length: quantidade }, (_, i) => (i === quantidade - 1 ? valorUltima : valorParcela));
}

export const STATUS_PAGAMENTO_EM_ABERTO: StatusPagamento[] = [
    StatusPagamento.PENDENTE,
    StatusPagamento.ATRASADO,
    StatusPagamento.PAGAMENTO_AUTOMATICO,
];

export function descontarDasParcelas(valores: number[], reducao: number) {
    const totalAberto = valores.reduce((acc, valor) => acc + valor, 0);
    if (valores.length === 0 || totalAberto <= 0) return valores.map(() => 0);
    const novoTotal = Math.max(0, Number((totalAberto - reducao).toFixed(2)));
    const novos = valores.map((valor) => Math.floor(((valor * novoTotal) / totalAberto) * 100) / 100);
    const semUltima = novos.slice(0, -1).reduce((acc, valor) => acc + valor, 0);
    novos[novos.length - 1] = Number((novoTotal - semUltima).toFixed(2));
    return novos;
}

export function vencimentoDaParcela(numero: number) {
    return dayjs().add(numero - 1, 'month').endOf('month').format('DD/MM/YYYY');
}

export function totalDoItem(item: { unidade: string | null; quantidade: number }, precoUnitario: number, convidados: number) {
    const multiplicador = item.unidade === 'por pessoa' ? item.quantidade * convidados : item.quantidade;
    return Number((precoUnitario * multiplicador).toFixed(2));
}

export function aditivoPendente(prisma: Pick<PrismaService, 'aditivo'>, eventoId: number) {
    return prisma.aditivo.findFirst({ where: { eventoId, confirmadoEm: null } });
}

export async function abrirAditivo(
    tx: Prisma.TransactionClient,
    pendente: Aditivo | null,
    evento: { id: number; status: StatusEvento },
    usuarioId: number,
    agora: string,
) {
    if (pendente) return pendente;
    const { _max } = await tx.aditivo.aggregate({ where: { eventoId: evento.id }, _max: { numero: true } });
    const numero = (_max.numero ?? 0) + 1;
    const aditivo = await tx.aditivo.create({
        data: { eventoId: evento.id, numero, statusAnterior: evento.status, criadoEm: agora },
    });
    await tx.evento.update({
        where: { id: evento.id },
        data: { status: StatusEvento.AGUARDANDO_ADITIVO, atualizadoEm: agora },
    });
    await tx.historicoEvento.create({
        data: {
            eventoId: evento.id,
            usuarioId,
            statusAnterior: evento.status,
            statusNovo: StatusEvento.AGUARDANDO_ADITIVO,
            observacao: `${descricaoAditivo(numero)} criado`,
            criadoEm: agora,
        },
    });
    return aditivo;
}

export async function descartarAditivoSeVazio(tx: Prisma.TransactionClient, pendente: Aditivo, usuarioId: number, agora: string) {
    const [itens, alteracoes, atual] = await Promise.all([
        tx.itemEvento.count({ where: { OR: [{ aditivoId: pendente.id }, { removidoNoAditivoId: pendente.id }] } }),
        tx.alteracaoItemAditivo.count({ where: { aditivoId: pendente.id } }),
        tx.aditivo.findUnique({ where: { id: pendente.id }, select: { quantidadeConvidadosNova: true } }),
    ]);
    if (itens + alteracoes > 0 || atual?.quantidadeConvidadosNova != null) return;

    await tx.aditivo.delete({ where: { id: pendente.id } });
    if (pendente.url) {
        await tx.documento.deleteMany({
            where: { eventoId: pendente.eventoId, tipo: TIPO_DOCUMENTO_ADITIVO, url: pendente.url },
        });
    }
    await tx.evento.update({
        where: { id: pendente.eventoId },
        data: { status: pendente.statusAnterior, atualizadoEm: agora },
    });
    await tx.historicoEvento.create({
        data: {
            eventoId: pendente.eventoId,
            usuarioId,
            statusAnterior: StatusEvento.AGUARDANDO_ADITIVO,
            statusNovo: pendente.statusAnterior,
            observacao: `${descricaoAditivo(pendente.numero)} descartado: não restou nenhuma alteração nele`,
            criadoEm: agora,
        },
    });
}
