import {
    BadRequestException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { enviarDocumentoHtml } from 'src/common/documentos-storage';
import { Pagamento, StatusEvento } from '@prisma/client';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { normalizarOpcoes } from 'src/common/opcoes';
import {
    aditivoPendente,
    totalDoItem,
    descontarDasParcelas,
    DESCRICAO_DEVOLUCAO,
    descricaoAditivo,
    ehAjusteDeParcela,
    ehDevolucao,
    dividirEmParcelas,
    lerItemDeParcela,
    parcelaDoAjuste,
    STATUS_PAGAMENTO_EM_ABERTO,
    TIPO_DOCUMENTO_ADITIVO,
    TIPO_DOCUMENTO_ADITIVO_ASSINADO,
    UNIDADE_AJUSTE_DE_PARCELA,
    vencimentoDaParcela,
} from 'src/common/aditivo';
import { registroHistorico } from 'src/common/historico';
import { descreverParcela } from 'src/common/pagamento-automatico';
import { ocultarCartao } from 'src/pagamento/pagamento.service';
import { PrismaService } from 'src/prisma/prisma.service';

const somar = (lista: { valor: number }[]) => lista.reduce((acc, p) => acc + p.valor, 0);

// O que o cliente já pagou, descontadas as devoluções já feitas ou ainda a fazer.
function totalPagoPeloCliente(pagamentos: Pagamento[]) {
    return Number(
        (
            somar(pagamentos.filter((p) => !ehDevolucao(p) && p.status === 'PAGO')) -
            somar(pagamentos.filter((p) => ehDevolucao(p) && p.status !== 'CANCELADO'))
        ).toFixed(2),
    );
}

const parcelasEmAberto = (pagamentos: Pagamento[]) =>
    pagamentos.filter((p) => !ehDevolucao(p) && STATUS_PAGAMENTO_EM_ABERTO.includes(p.status));

type AditivoComEvento = NonNullable<Awaited<ReturnType<AditivoService['buscarPendente']>>>;

// Como a devolução ao cliente é gerada: em quantas parcelas e com qual forma de pagamento (opcional).
type OpcoesDaDevolucao = { parcelas: number; metodo?: string };
const METODOS_DA_DEVOLUCAO = ['Pix', 'Boleto', 'Cartão'];
const MAXIMO_PARCELAS_DA_DEVOLUCAO = 60;

@Injectable()
export class AditivoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    private async buscarPendente(id: number) {
        const aditivo = await this.prisma.aditivo.findUnique({
            where: { id },
            include: {
                evento: {
                    select: {
                        id: true,
                        nome: true,
                        status: true,
                        clienteId: true,
                        dataEvento: true,
                        quantidadeConvidados: true,
                        cliente: { select: { nome: true } },
                    },
                },
            },
        });
        if (!aditivo) throw new NotFoundException('Aditivo não encontrado.');
        if (aditivo.confirmadoEm) throw new BadRequestException('A assinatura deste aditivo já foi confirmada.');
        return aditivo;
    }

    private exigirCliente(aditivo: AditivoComEvento) {
        const usuario = this.casl.usuario;
        if (usuario.papel !== 'CLIENTE' || usuario.id !== aditivo.evento.clienteId) {
            throw new UnauthorizedException('Processo não autorizado');
        }
    }

    private exigirAdministrador() {
        if (this.casl.usuario.papel !== 'ADMINISTRADOR') throw new UnauthorizedException('Processo não autorizado');
    }

    private historico(aditivo: AditivoComEvento, observacao: string) {
        return registroHistorico(this.prisma, {
            eventoId: aditivo.eventoId,
            statusEvento: aditivo.evento.status,
            usuario: this.casl.usuario,
            partes: [observacao],
        });
    }

    // O documento é gerado no navegador do cliente; a cada mudança nos serviços ou nas parcelas ele é gerado de novo.
    async salvarDocumento(id: number, html: string, parcelas = 1) {
        const aditivo = await this.buscarPendente(id);
        // O administrador também gera o documento quando é ele quem altera preços pelo aditivo.
        if (this.casl.usuario.papel !== 'ADMINISTRADOR') this.exigirCliente(aditivo);
        if (aditivo.assinadoUrl) {
            throw new BadRequestException('Cancele o envio do aditivo assinado antes de gerar o aditivo novamente.');
        }
        const url = await enviarDocumentoHtml(`aditivos/${aditivo.eventoId}`, html, 'aditivo');
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.aditivo.update({ where: { id }, data: { url, parcelas } }),
            ...(parcelas !== aditivo.parcelas
                ? [
                      this.historico(
                          aditivo,
                          `${descricaoAditivo(aditivo.numero)}: parcelas "${aditivo.parcelas}" → "${parcelas}"`,
                      ),
                  ]
                : []),
            aditivo.url
                ? this.prisma.documento.updateMany({
                      where: { eventoId: aditivo.eventoId, tipo: TIPO_DOCUMENTO_ADITIVO, url: aditivo.url },
                      data: { url },
                  })
                : this.prisma.documento.create({
                      data: {
                          eventoId: aditivo.eventoId,
                          enviadoPorId: this.casl.usuario.id,
                          nomeArquivo: `${aditivo.evento.nome} - ${descricaoAditivo(aditivo.numero)} - ${agora}`,
                          tipo: TIPO_DOCUMENTO_ADITIVO,
                          url,
                          visibilidade: ['CLIENTE', 'EQUIPE'],
                          criadoEm: agora,
                      },
                  }),
        ]);
        return atualizado;
    }

    // Cancela o aditivo pendente (ainda sem assinatura enviada): os ajustes de valor e as prorrogações que ele já aplicou
    // voltam ao que eram, os serviços que ele incluiu saem, as remoções e mudanças que ele guardava são descartadas
    // e o evento volta ao status de antes. O cliente do evento e o administrador podem cancelar.
    async cancelar(id: number) {
        const aditivo = await this.buscarPendente(id);
        if (this.casl.usuario.papel === 'CLIENTE') this.exigirCliente(aditivo);
        else this.exigirAdministrador();
        if (aditivo.assinadoUrl) {
            throw new BadRequestException('Cancele o envio do aditivo assinado antes de cancelar o aditivo.');
        }
        const [itens, parcelas, itensDoEvento] = await Promise.all([
            this.prisma.itemEvento.findMany({ where: { aditivoId: id } }),
            this.prisma.pagamento.findMany({ where: { eventoId: aditivo.eventoId } }),
            this.prisma.itemEvento.findMany({ where: { eventoId: aditivo.eventoId } }),
        ]);

        // A mudança de valor de uma parcela é decisão da organização: o cliente não cancela o aditivo que a traz
        // (se não concorda, não assina). Um aditivo só com prorrogação (valor zero) ele pode cancelar.
        if (this.casl.usuario.papel === 'CLIENTE' && itens.some((i) => ehAjusteDeParcela(i) && i.total !== 0)) {
            throw new UnauthorizedException(
                'Este aditivo traz uma mudança de valor de parcela feita pela organização: só a organização pode cancelá-lo.',
            );
        }

        // Cada parcela volta ao que era antes deste aditivo: o valor (se mudou) e o vencimento (se foi prorrogado).
        const reversoes: { parcela: Pagamento; valor?: number; vencimento?: string }[] = [];
        for (const item of itens) {
            if (!ehAjusteDeParcela(item)) continue;
            const parcela = parcelas.find((p) => p.id === parcelaDoAjuste(item));
            if (!parcela) continue;
            const aberta = STATUS_PAGAMENTO_EM_ABERTO.includes(parcela.status);
            if (item.total !== 0 && !aberta) {
                throw new BadRequestException(
                    `A parcela ${descreverParcela(parcela)} já foi paga: o ajuste de valor dela não pode ser desfeito.`,
                );
            }
            const { vencimentoDe } = lerItemDeParcela(item);
            reversoes.push({
                parcela,
                ...(item.total !== 0 ? { valor: Number((parcela.valor - item.total).toFixed(2)) } : {}),
                ...(vencimentoDe && vencimentoDe !== '—' && aberta ? { vencimento: vencimentoDe } : {}),
            });
        }
        // Valor do evento sem o que este aditivo trouxe: os itens que não são dele.
        const valorSemOAditivo = Number(
            itensDoEvento.filter((i) => i.aditivoId !== id).reduce((acc, i) => acc + i.total, 0).toFixed(2),
        );
        const descricao = descricaoAditivo(aditivo.numero);
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');

        await this.prisma.$transaction([
            ...reversoes
                .filter(({ valor, vencimento }) => valor !== undefined || vencimento !== undefined)
                .map(({ parcela, valor, vencimento }) =>
                    this.prisma.pagamento.update({
                        where: { id: parcela.id },
                        data: {
                            ...(valor !== undefined ? { valor } : {}),
                            ...(vencimento !== undefined ? { vencimento } : {}),
                        },
                    }),
                ),
            this.prisma.itemEvento.deleteMany({ where: { aditivoId: id } }),
            this.prisma.itemEvento.updateMany({ where: { removidoNoAditivoId: id }, data: { removidoNoAditivoId: null } }),
            this.prisma.alteracaoItemAditivo.deleteMany({ where: { aditivoId: id } }),
            ...(aditivo.url
                ? [
                      this.prisma.documento.deleteMany({
                          where: { eventoId: aditivo.eventoId, tipo: TIPO_DOCUMENTO_ADITIVO, url: aditivo.url },
                      }),
                  ]
                : []),
            this.prisma.aditivo.delete({ where: { id } }),
            this.prisma.evento.update({
                where: { id: aditivo.eventoId },
                data: { status: aditivo.statusAnterior, valorProposto: valorSemOAditivo, atualizadoEm: agora },
            }),
            this.prisma.historicoEvento.create({
                data: {
                    eventoId: aditivo.eventoId,
                    usuarioId: this.casl.usuario.id,
                    statusAnterior: StatusEvento.AGUARDANDO_ADITIVO,
                    statusNovo: aditivo.statusAnterior,
                    observacao: [
                        `${descricao} cancelado`,
                        ...reversoes.flatMap(({ parcela, valor, vencimento }) => [
                            ...(valor !== undefined ? [`parcela ${descreverParcela(parcela)} volta a R$ ${valor.toFixed(2)}`] : []),
                            ...(vencimento !== undefined ? [`parcela ${descreverParcela(parcela)} volta a vencer em ${vencimento}`] : []),
                        ]),
                        `valor total do evento R$ ${valorSemOAditivo.toFixed(2)}`,
                    ]
                        .map((parte) => parte.replace(/;/g, ','))
                        .join('; '),
                    criadoEm: agora,
                },
            }),
        ]);
        return { cancelado: true };
    }

    async enviarAssinatura(id: number, assinadoUrl: string) {
        const aditivo = await this.buscarPendente(id);
        this.exigirCliente(aditivo);
        if (!aditivo.url) throw new BadRequestException('O aditivo ainda não foi gerado.');
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.aditivo.update({
                where: { id },
                data: { assinadoUrl, assinadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') },
            }),
            this.historico(aditivo, `${descricaoAditivo(aditivo.numero)} assinado enviado`),
        ]);
        return atualizado;
    }

    async removerAssinatura(id: number) {
        const aditivo = await this.buscarPendente(id);
        const cliente = this.casl.usuario.papel === 'CLIENTE';
        if (cliente) this.exigirCliente(aditivo);
        else this.exigirAdministrador();
        if (!aditivo.assinadoUrl) throw new BadRequestException('Nenhum aditivo assinado foi enviado.');

        const descricao = descricaoAditivo(aditivo.numero);
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.aditivo.update({ where: { id }, data: { assinadoUrl: null, assinadoEm: null } }),
            this.historico(
                aditivo,
                cliente ? `Envio do ${descricao} assinado cancelado` : `Assinatura do ${descricao} invalidada`,
            ),
        ]);
        return atualizado;
    }

    // Valor do evento já pago por completo: as parcelas em aberto são excluídas e o que foi pago a mais
    // vira a linha "Devolução ao cliente", que a organização paga.
    private operacoesDeQuitacao(
        evento: { id: number; status: StatusEvento },
        emAberto: Pagamento[],
        valorADevolver: number,
        origem: string,
        agora: string,
        { parcelas, metodo }: OpcoesDaDevolucao = { parcelas: 1 },
    ) {
        const devolucoes = dividirEmParcelas(valorADevolver, parcelas).map((valor, i) => ({
            eventoId: evento.id,
            descricao: DESCRICAO_DEVOLUCAO,
            numeroParcela: i + 1,
            totalParcelas: parcelas,
            valor,
        }));
        const historico = (partes: string[]) =>
            registroHistorico(this.prisma, { eventoId: evento.id, statusEvento: evento.status, usuario: this.casl.usuario, partes });
        return [
            ...emAberto.flatMap((parcela) => [
                historico([
                    `Pagamento ${descreverParcela(parcela)} excluído (${origem})`,
                    evento.status === StatusEvento.CANCELADO ? 'o evento foi cancelado' : 'o valor do evento já foi pago',
                ]),
                this.prisma.pagamento.delete({ where: { id: parcela.id } }),
            ]),
            ...(valorADevolver > 0
                ? devolucoes.flatMap((devolucao) => [
                      this.prisma.pagamento.create({
                          data: {
                              ...devolucao,
                              vencimento: vencimentoDaParcela(devolucao.numeroParcela),
                              ...(metodo ? { metodo } : {}),
                              registradoPorId: this.casl.usuario.id,
                              criadoEm: agora,
                          },
                      }),
                      historico([
                          `Pagamento solicitado ${descreverParcela(devolucao)}: Pendente (${origem})${metodo ? `, ${metodo}` : ''}`,
                      ]),
                  ])
                : []),
        ];
    }

    // Parcelas e forma de pagamento da devolução, escolhidas pelo administrador ao gerá-la (sem escolha: 1 parcela, sem método).
    private opcoesDaDevolucao(dados: { parcelas?: unknown; metodo?: unknown } | undefined, valor: number): OpcoesDaDevolucao {
        const bruto = dados?.parcelas;
        const parcelas = bruto === undefined || bruto === null || bruto === '' ? 1 : Number(bruto);
        if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > MAXIMO_PARCELAS_DA_DEVOLUCAO) {
            throw new BadRequestException(`Informe de 1 a ${MAXIMO_PARCELAS_DA_DEVOLUCAO} parcelas para a devolução.`);
        }
        if (Math.floor((valor / parcelas) * 100) < 1) {
            throw new BadRequestException('O valor da devolução é pequeno demais para essa quantidade de parcelas.');
        }
        const metodo = dados?.metodo;
        if (metodo === undefined || metodo === null || metodo === '') return { parcelas };
        if (typeof metodo !== 'string' || !METODOS_DA_DEVOLUCAO.includes(metodo)) {
            throw new BadRequestException(`Escolha a forma de pagamento da devolução: ${METODOS_DA_DEVOLUCAO.join(', ')}.`);
        }
        return { parcelas, metodo };
    }

    // Acerta eventos em que o cliente já pagou todo o valor, mas ainda há parcelas em aberto ou valor
    // pago a mais sem devolução (ex.: aditivos confirmados antes desta regra existir).
    async acertarPagamentos(eventoId: number, dados?: { parcelas?: unknown; metodo?: unknown }) {
        this.exigirAdministrador();
        const evento = await this.prisma.evento.findUnique({ where: { id: eventoId }, select: { id: true, status: true } });
        if (!evento) throw new NotFoundException('Evento não encontrado.');
        const pendente = await aditivoPendente(this.prisma, eventoId);
        const [{ _sum: doEvento }, pagamentos] = await Promise.all([
            // Serviços do aditivo pendente ainda não fazem parte do valor do evento.
            this.prisma.itemEvento.aggregate({
                // Os ajustes de valor de parcela já valem (a parcela e o total mudaram na hora), mesmo no aditivo pendente.
                where: {
                    eventoId,
                    ...(pendente
                        ? { OR: [{ aditivoId: null }, { aditivoId: { not: pendente.id } }, { unidade: UNIDADE_AJUSTE_DE_PARCELA }] }
                        : {}),
                },
                _sum: { total: true },
            }),
            this.prisma.pagamento.findMany({ where: { eventoId }, orderBy: { id: 'asc' } }),
        ]);
        // Evento cancelado: nada mais é devido, então tudo o que o cliente pagou volta para ele.
        const cancelado = evento.status === StatusEvento.CANCELADO;
        const valorEvento = cancelado ? 0 : Number((doEvento.total ?? 0).toFixed(2));
        const totalPago = totalPagoPeloCliente(pagamentos);
        if (totalPago < valorEvento) throw new BadRequestException('O cliente ainda não pagou todo o valor do evento.');
        const emAberto = parcelasEmAberto(pagamentos);
        const valorADevolver = Number((totalPago - valorEvento).toFixed(2));
        if (emAberto.length === 0 && valorADevolver <= 0) {
            throw new BadRequestException('Os pagamentos já estão de acordo com o valor do evento.');
        }
        const opcoesDaDevolucao = valorADevolver > 0 ? this.opcoesDaDevolucao(dados, valorADevolver) : undefined;

        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        await this.prisma.$transaction(
            this.operacoesDeQuitacao(
                evento,
                emAberto,
                valorADevolver,
                cancelado ? 'cancelamento do evento' : 'acerto dos pagamentos com o valor do evento',
                agora,
                opcoesDaDevolucao,
            ),
        );
        const atualizados = await this.prisma.pagamento.findMany({ where: { eventoId }, orderBy: { id: 'asc' } });
        return atualizados.map(ocultarCartao);
    }

    // Com a assinatura confirmada, o evento volta ao status de antes do aditivo e os serviços marcados
    // para remoção saem do evento. Se o valor aumentou, a diferença é dividida nas parcelas escolhidas pelo
    // cliente; se diminuiu, é descontada das parcelas em aberto. Se o novo valor já estiver todo pago,
    // as parcelas em aberto são excluídas e o que foi pago a mais vira uma devolução ao cliente.
    async confirmar(id: number) {
        this.exigirAdministrador();
        const aditivo = await this.buscarPendente(id);
        if (!aditivo.assinadoUrl) throw new BadRequestException('O cliente ainda não enviou o aditivo assinado.');

        const [itens, pagamentos, todasAlteracoes] = await Promise.all([
            this.prisma.itemEvento.findMany({ where: { eventoId: aditivo.eventoId } }),
            this.prisma.pagamento.findMany({ where: { eventoId: aditivo.eventoId }, orderBy: { id: 'asc' } }),
            this.prisma.alteracaoItemAditivo.findMany({ where: { aditivoId: id }, include: { item: true } }),
        ]);
        const convidadosAtuais = aditivo.evento.quantidadeConvidados;
        const convidadosNovos = aditivo.quantidadeConvidadosNova ?? convidadosAtuais;
        const mudouConvidados = convidadosNovos !== convidadosAtuais;
        const removidos = itens.filter((i) => i.removidoNoAditivoId === id);
        // Mudanças de preço/opções em itens já contratados (os removidos por este aditivo não contam);
        // itens por pessoa também acompanham o novo número de convidados.
        const alteracoes = todasAlteracoes
            .filter((a) => a.item.removidoNoAditivoId !== id)
            .map((a) => {
                const precoUnitario = a.precoUnitarioNovo ?? a.item.precoUnitario;
                const recalcula = a.precoUnitarioNovo !== null || (mudouConvidados && a.item.unidade === 'por pessoa');
                const total = recalcula ? totalDoItem(a.item, precoUnitario, convidadosNovos) : a.item.total;
                return { ...a, precoUnitario, total };
            });
        // Itens por pessoa sem outra mudança: só o total acompanha o novo número de convidados.
        const recalculados = mudouConvidados
            ? itens
                  .filter(
                      (i) =>
                          i.unidade === 'por pessoa' &&
                          i.removidoNoAditivoId !== id &&
                          !alteracoes.some((a) => a.itemEventoId === i.id),
                  )
                  .map((item) => ({ item, total: totalDoItem(item, item.precoUnitario, convidadosNovos) }))
            : [];
        const soma = (valores: number[]) => valores.reduce((acc, v) => acc + v, 0);
        const valorAnterior = soma(itens.filter((i) => i.aditivoId !== id).map((i) => i.total));
        const novoValorEvento = Number(
            (
                soma(itens.filter((i) => i.removidoNoAditivoId !== id).map((i) => i.total)) +
                soma(alteracoes.map((a) => a.total - a.item.total)) +
                soma(recalculados.map((r) => r.total - r.item.total))
            ).toFixed(2),
        );
        const diferenca = Number((novoValorEvento - valorAnterior).toFixed(2));
        // Os ajustes de valor de parcela já mudaram a parcela e o total do evento quando o administrador os fez:
        // não geram parcela nova nem desconto nas demais.
        const somaDosAjustes = itens
            .filter((i) => i.aditivoId === id && ehAjusteDeParcela(i))
            .reduce((acc, i) => acc + i.total, 0);
        const diferencaServicos = Number((diferenca - somaDosAjustes).toFixed(2));
        const descricao = descricaoAditivo(aditivo.numero);
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const parcelas = dividirEmParcelas(diferencaServicos, aditivo.parcelas).map((valor, i) => ({
            eventoId: aditivo.eventoId,
            descricao,
            numeroParcela: i + 1,
            totalParcelas: aditivo.parcelas,
            valor,
        }));

        const emAberto = parcelasEmAberto(pagamentos);
        const totalPago = totalPagoPeloCliente(pagamentos);
        const quitado = diferencaServicos < 0 && totalPago >= novoValorEvento;
        // Ainda falta pagar: as parcelas em aberto passam a somar o que falta do novo valor do evento.
        const reducao = diferencaServicos < 0 && !quitado ? Math.max(0, somar(emAberto) - (novoValorEvento - totalPago)) : 0;
        const novosValores = descontarDasParcelas(emAberto.map((p) => p.valor), reducao);
        const ajustadas = reducao > 0 ? emAberto.filter((p, i) => novosValores[i] !== p.valor) : [];
        const zeradas = ajustadas.filter((p) => novosValores[emAberto.indexOf(p)] === 0);
        const valorADevolver = quitado ? Number((totalPago - novoValorEvento).toFixed(2)) : 0;

        const [atualizado] = await this.prisma.$transaction([
            this.prisma.aditivo.update({ where: { id }, data: { confirmadoEm: agora } }),
            this.prisma.evento.update({
                where: { id: aditivo.eventoId },
                data: {
                    status: aditivo.statusAnterior,
                    valorProposto: novoValorEvento,
                    ...(mudouConvidados ? { quantidadeConvidados: convidadosNovos } : {}),
                    atualizadoEm: agora,
                },
            }),
            ...(mudouConvidados
                ? [
                      registroHistorico(this.prisma, {
                          eventoId: aditivo.eventoId,
                          statusEvento: aditivo.statusAnterior,
                          usuario: this.casl.usuario,
                          partes: [`Número de convidados alterado pelo ${descricaoAditivo(aditivo.numero)}: ${convidadosAtuais} → ${convidadosNovos}`],
                      }),
                  ]
                : []),
            ...recalculados.flatMap(({ item, total }) => [
                this.prisma.itemEvento.update({ where: { id: item.id }, data: { total } }),
                registroHistorico(this.prisma, {
                    eventoId: aditivo.eventoId,
                    statusEvento: aditivo.statusAnterior,
                    usuario: this.casl.usuario,
                    partes: [
                        `Item "${item.nome ?? item.descricao}" recalculado pelo ${descricaoAditivo(aditivo.numero)}`,
                        `total R$ ${item.total.toFixed(2)} → R$ ${total.toFixed(2)} (${convidadosNovos} convidados)`,
                    ],
                }),
            ]),
            this.prisma.historicoEvento.create({
                data: {
                    eventoId: aditivo.eventoId,
                    usuarioId: this.casl.usuario.id,
                    statusAnterior: StatusEvento.AGUARDANDO_ADITIVO,
                    statusNovo: aditivo.statusAnterior,
                    observacao: `Assinatura do ${descricao} confirmada`,
                    criadoEm: agora,
                },
            }),
            ...removidos.map((item) =>
                registroHistorico(this.prisma, {
                    eventoId: aditivo.eventoId,
                    statusEvento: aditivo.statusAnterior,
                    usuario: this.casl.usuario,
                    partes: [`Item removido pelo ${descricao}: ${item.nome ?? item.descricao} (R$ ${item.total.toFixed(2)})`],
                }),
            ),
            this.prisma.itemEvento.deleteMany({ where: { removidoNoAditivoId: id } }),
            ...alteracoes.flatMap((a) => {
                const nomeItem = a.item.nome ?? a.item.descricao;
                const listar = (opcoes: unknown) => normalizarOpcoes(opcoes).map((o) => o.nome).join(', ') || '—';
                const partes = [
                    ...(a.precoUnitarioNovo !== null
                        ? [`preço unitário R$ ${a.item.precoUnitario.toFixed(2)} → R$ ${a.precoUnitario.toFixed(2)} (total R$ ${a.item.total.toFixed(2)} → R$ ${a.total.toFixed(2)})`]
                        : []),
                    ...(a.precoUnitarioNovo === null && a.total !== a.item.total
                        ? [`total R$ ${a.item.total.toFixed(2)} → R$ ${a.total.toFixed(2)} (${convidadosNovos} convidados)`]
                        : []),
                    ...(a.alteraOpcoes ? [`opções "${listar(a.item.opcoes)}" → "${listar(a.opcoesNovas)}"`] : []),
                ];
                return [
                    this.prisma.itemEvento.update({
                        where: { id: a.itemEventoId },
                        data: {
                            precoUnitario: a.precoUnitario,
                            total: a.total,
                            ...(a.alteraOpcoes ? { opcoes: normalizarOpcoes(a.opcoesNovas) } : {}),
                        },
                    }),
                    registroHistorico(this.prisma, {
                        eventoId: aditivo.eventoId,
                        statusEvento: aditivo.statusAnterior,
                        usuario: this.casl.usuario,
                        partes: [`Item "${nomeItem}" alterado pelo ${descricao}`, ...partes],
                    }),
                ];
            }),
            this.prisma.documento.create({
                data: {
                    eventoId: aditivo.eventoId,
                    enviadoPorId: aditivo.evento.clienteId,
                    nomeArquivo: `${aditivo.evento.nome} - ${descricao} assinado - ${aditivo.evento.cliente.nome} - ${agora}`,
                    tipo: TIPO_DOCUMENTO_ADITIVO_ASSINADO,
                    url: aditivo.assinadoUrl,
                    visibilidade: ['CLIENTE', 'EQUIPE'],
                    criadoEm: agora,
                },
            }),
            ...(diferencaServicos > 0
                ? parcelas.flatMap((parcela) => [
                      this.prisma.pagamento.create({
                          data: {
                              ...parcela,
                              vencimento: vencimentoDaParcela(parcela.numeroParcela),
                              registradoPorId: this.casl.usuario.id,
                              criadoEm: agora,
                          },
                      }),
                      registroHistorico(this.prisma, {
                          eventoId: aditivo.eventoId,
                          statusEvento: aditivo.statusAnterior,
                          usuario: this.casl.usuario,
                          partes: [`Pagamento solicitado ${descreverParcela(parcela)}: Pendente`],
                      }),
                  ])
                : []),
            ...ajustadas
                .filter((parcela) => !zeradas.includes(parcela))
                .flatMap((parcela) => {
                    const valor = novosValores[emAberto.indexOf(parcela)];
                    return [
                        this.prisma.pagamento.update({ where: { id: parcela.id }, data: { valor } }),
                        registroHistorico(this.prisma, {
                            eventoId: aditivo.eventoId,
                            statusEvento: aditivo.statusAnterior,
                            usuario: this.casl.usuario,
                            partes: [
                                `Pagamento ${descreverParcela(parcela)} ajustado pelo ${descricao}: R$ ${parcela.valor.toFixed(2)} → R$ ${valor.toFixed(2)}`,
                            ],
                        }),
                    ];
                }),
            ...zeradas.flatMap((parcela) => [
                registroHistorico(this.prisma, {
                    eventoId: aditivo.eventoId,
                    statusEvento: aditivo.statusAnterior,
                    usuario: this.casl.usuario,
                    partes: [`Pagamento ${descreverParcela(parcela)} excluído pelo ${descricao}`, 'a parcela ficou sem valor'],
                }),
                this.prisma.pagamento.delete({ where: { id: parcela.id } }),
            ]),
            ...(quitado
                ? this.operacoesDeQuitacao(
                      { id: aditivo.eventoId, status: aditivo.statusAnterior },
                      emAberto,
                      valorADevolver,
                      descricao,
                      agora,
                  )
                : []),
        ]);
        return atualizado;
    }
}
