import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateItemEventoDto } from './dto/item-evento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { recalcularValorEvento } from 'src/common/valor-evento';
import { WhatsappService } from 'src/whatsapp/whatsapp.service';
import {
    catalogoDoItem,
    lerSolicitacoes,
    mesmoNome,
    normalizarOpcoes,
    novosPedidosDeOpcao,
    OpcaoServico,
    opcoesEscolhidas,
    SolicitacaoOpcao,
} from 'src/common/opcoes';
import { Aditivo, Evento, ItemEvento, Prisma, Servico, StatusEvento } from '@prisma/client';
import {
    abrirAditivo,
    aditivoPendente,
    descartarAditivoSeVazio,
    descricaoAditivo,
    ehItemDeParcela,
    STATUS_ACEITAM_ADITIVO,
    totalDoItem,
} from 'src/common/aditivo';

const CAMPOS_ITEM_HISTORICO: Record<string, string> = {
    descricao: 'Descrição',
    quantidade: 'Quantidade',
    precoUnitario: 'Preço unitário',
    total: 'Total',
};

function normalizarParaComparacao(valor: unknown) {
    return valor === null || valor === undefined ? '' : valor;
}

function descreverAlteracoesItem(atual: Record<string, any>, dado: Record<string, any>): string | undefined {
    const alteracoes: string[] = [];
    for (const [campo, rotulo] of Object.entries(CAMPOS_ITEM_HISTORICO)) {
        if (dado[campo] === undefined) continue;
        const valorAtual = normalizarParaComparacao(atual[campo]);
        const valorNovo = normalizarParaComparacao(dado[campo]);
        if (String(valorAtual) === String(valorNovo)) continue;
        alteracoes.push(`${rotulo}: "${valorAtual || '—'}" → "${valorNovo || '—'}"`);
    }
    return alteracoes.length > 0 ? alteracoes.join('; ') : undefined;
}

function regraQuantidade(servico: Servico | null) {
    if (!servico) return undefined;
    if (servico.porPessoa) return { unidade: 'por pessoa', escolheQtd: false };
    if (servico.vaiEscolherQtd) return { unidade: servico.unidade ?? '', escolheQtd: true };
    return { unidade: '', escolheQtd: false };
}

function descreverItemAdicionado(data: CreateItemEventoDto, total: number) {
    const opcoes = (data.opcoes ?? []) as OpcaoServico[];
    const pedidos = data.opcoesSolicitadas ?? [];
    return `${data.nome ?? data.descricao} (${data.quantidade>1 ? ` qtd ${data.quantidade} ${data.unidade},` : ''} R$ ${total.toFixed(2)}); ${data.descricao!=="" ? `Descrição do item: "${data.descricao}"` : ''}${
        opcoes.length > 0 ? `; Opções: ${opcoes.map((o) => o.nome).join(', ')}` : ''
    }${pedidos.length > 0 ? `; Opções solicitadas: ${pedidos.map((p) => p.nome).join(', ')}` : ''}`;
}

// O aluguel do espaço é obrigatório: ignora maiúsculas/minúsculas e espaços extras.
const ehAluguelDoEspaco = (item: { nome: string | null; servico?: { nome: string } | null }) =>
    [item.nome, item.servico?.nome].some((nome) => nome?.trim().toLowerCase() === 'aluguel do espaço');

const formatarPreco = (valor: number) => `R$ ${valor.toFixed(2).replace('.', ',')}`;

const EM_ADITIVO: StatusEvento[] = [...STATUS_ACEITAM_ADITIVO, StatusEvento.AGUARDANDO_ADITIVO];
const MSG_ADITIVO_ASSINADO = 'Cancele o envio do aditivo assinado para alterar os serviços.';
// O ajuste de valor e o pedido de prorrogação de uma parcela nascem na lista de pagamentos (a edição da parcela já mudou
// o valor e o total do evento). Para desfazer um ajuste, a parcela é editada de volta ao valor anterior.
const MSG_AJUSTE_DE_PARCELA =
    'Este item do aditivo é de uma parcela e muda pela lista de pagamentos. Para desfazer um ajuste de valor, edite a parcela de volta ao valor anterior.';

@Injectable()
export class ItemEventoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService, private whatsapp: WhatsappService) {}

    // Avisa só o cliente do evento quando o preço de um item dele muda (se ele aceitou receber mensagens).
    private async avisarPrecoDoItem(item: { eventoId: number; nome: string | null; descricao: string }, de: number, para: number) {
        try {
            const evento = await this.prisma.evento.findUnique({
                where: { id: item.eventoId },
                select: { nome: true, cliente: { select: { nome: true, contato: true, whatsappJid: true, vaiReceberNovidades: true } } },
            });
            if (!evento?.cliente.vaiReceberNovidades) return;
            await this.whatsapp.enviarParaUsuario(
                evento.cliente,
                `Olá ${evento.cliente.nome}, o preço do item ${item.nome ?? item.descricao} no seu evento "${evento.nome}" foi alterado de ${formatarPreco(de)} para ${formatarPreco(para)}. Qualquer dúvida, fale conosco!`,
            );
        } catch (error) {
            console.error('Erro ao avisar mudança de preço do item por WhatsApp:', error);
        }
    }

    async create(data: CreateItemEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const evento = await this.prisma.evento.findUnique({ where: { id: data.eventoId } });
        if (!evento) {
            throw new UnauthorizedException("Evento não encontrado");
        }

        const repetido = await this.prisma.itemEvento.findFirst({
            where: { eventoId: data.eventoId, servicoId: data.servicoId },
        });
        if (repetido) {
            throw new BadRequestException('Este serviço já foi adicionado ao evento.');
        }

        const servico = await this.prisma.servico.findUnique({ where: { id: data.servicoId } });
        // Pedidos de opções novas entram sempre pendentes (nada que venha pronto do navegador é aceito).
        const { solicitacoesOpcao, opcoesSolicitadas: _ignorado, ...resto } = data;
        const pedidos = novosPedidosDeOpcao(servico?.opcoes, solicitacoesOpcao, dayjs().format('DD/MM/YYYY HH:mm:ss'));
        data = {
            ...resto,
            opcoes: opcoesEscolhidas(servico?.opcoes, data.opcoes),
            ...(pedidos.length > 0 ? { opcoesSolicitadas: pedidos } : {}),
        };
        // No aluguel do espaço as opções são opcionais; nos outros serviços com opções, pelo menos uma é obrigatória.
        if (
            normalizarOpcoes(servico?.opcoes).length > 0 &&
            (data.opcoes ?? []).length === 0 &&
            !ehAluguelDoEspaco({ nome: null, servico })
        ) {
            throw new BadRequestException(`Escolha pelo menos uma opção do serviço "${servico?.nome}" antes de incluí-lo no evento.`);
        }
        const regra = regraQuantidade(servico);
        if (regra) {
            data = { ...data, unidade: regra.unidade, quantidade: regra.escolheQtd ? data.quantidade : 1 };
        }

        const total = data.unidade === "por pessoa"
            ? data.precoUnitario * evento.quantidadeConvidados
            : regra && !regra.escolheQtd ? data.precoUnitario : data.total;
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        if (EM_ADITIVO.includes(evento.status)) {
            return this.adicionarPorAditivo(evento, { ...data, total }, agora);
        }

        const [item] = await this.prisma.$transaction([
            this.prisma.itemEvento.create({
                data: { ...data, total, criadoEm: agora },
                include: { servico: true, fornecedor: true },
            }),
            this.prisma.historicoEvento.create({
                data: {
                    eventoId: data.eventoId,
                    usuarioId: this.casl.usuario.id,
                    statusNovo: evento.status,
                    observacao: `Item adicionado: ${descreverItemAdicionado(data, total)}`,
                    criadoEm: agora,
                },
            }),
        ]);
        await recalcularValorEvento(this.prisma, data.eventoId);
        return item;
    }

    private exigirClienteNoAditivo() {
        if (this.casl.usuario.papel !== 'CLIENTE') {
            throw new BadRequestException('Depois da contratação, só o cliente pode alterar os serviços, por meio de um aditivo ao contrato.');
        }
    }

    // Incluir um serviço depois da contratação é com o cliente ou com a organização (o aditivo vale só com a assinatura do cliente).
    private exigirClienteOuAdministradorNoAditivo() {
        if (!['CLIENTE', 'ADMINISTRADOR'].includes(this.casl.usuario.papel)) {
            throw new BadRequestException('Depois da contratação, só o cliente ou a organização podem incluir serviços, por meio de um aditivo ao contrato.');
        }
    }

    private historicoAditivo(tx: Prisma.TransactionClient, eventoId: number, observacao: string, agora: string) {
        return tx.historicoEvento.create({
            data: {
                eventoId,
                usuarioId: this.casl.usuario.id,
                statusNovo: StatusEvento.AGUARDANDO_ADITIVO,
                observacao,
                criadoEm: agora,
            },
        });
    }

    private abrirAditivo(
        tx: Prisma.TransactionClient,
        pendente: Aditivo | null,
        evento: { id: number; status: StatusEvento },
        agora: string,
    ) {
        return abrirAditivo(tx, pendente, evento, this.casl.usuario.id, agora);
    }

    private descartarSeVazio(tx: Prisma.TransactionClient, pendente: Aditivo, agora: string) {
        return descartarAditivoSeVazio(tx, pendente, this.casl.usuario.id, agora);
    }

    // Depois da contratação, o item entra no aditivo pendente (o primeiro item cria o aditivo).
    private async adicionarPorAditivo(evento: Evento, data: CreateItemEventoDto & { total: number }, agora: string) {
        this.exigirClienteOuAdministradorNoAditivo();
        const pendente = await aditivoPendente(this.prisma, evento.id);
        if (pendente?.assinadoUrl) throw new BadRequestException(MSG_ADITIVO_ASSINADO);

        return this.prisma.$transaction(async (tx) => {
            const aditivo = await this.abrirAditivo(tx, pendente, evento, agora);
            const item = await tx.itemEvento.create({
                data: { ...data, aditivoId: aditivo.id, criadoEm: agora },
                include: { servico: true, fornecedor: true },
            });
            await this.historicoAditivo(
                tx,
                evento.id,
                `Item adicionado ao ${descricaoAditivo(aditivo.numero)}: ${descreverItemAdicionado(data, data.total)}`,
                agora,
            );
            return item;
        });
    }

    // Itens do aditivo pendente saem na hora. Os já contratados (do contrato original ou de aditivos confirmados)
    // só saem por um aditivo, quando a assinatura dele for confirmada.
    private async removerPorAditivo(item: ItemEvento, statusEvento: StatusEvento) {
        const pendente = await aditivoPendente(this.prisma, item.eventoId);
        // A organização só desfaz o que entrou no aditivo pendente; tirar um serviço já contratado é com o cliente.
        if (!pendente || item.aditivoId !== pendente.id) this.exigirClienteNoAditivo();
        if (pendente?.assinadoUrl) throw new BadRequestException(MSG_ADITIVO_ASSINADO);
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const nomeItem = item.nome ?? item.descricao;

        if (pendente && item.aditivoId === pendente.id) {
            return this.prisma.$transaction(async (tx) => {
                const removido = await tx.itemEvento.delete({ where: { id: item.id } });
                await this.historicoAditivo(tx, item.eventoId, `Item removido do ${descricaoAditivo(pendente.numero)}: ${nomeItem}`, agora);
                await this.descartarSeVazio(tx, pendente, agora);
                return removido;
            });
        }

        if (item.removidoNoAditivoId) throw new BadRequestException('A remoção deste serviço já está no aditivo pendente.');

        return this.prisma.$transaction(async (tx) => {
            const aditivo = await this.abrirAditivo(tx, pendente, { id: item.eventoId, status: statusEvento }, agora);
            const marcado = await tx.itemEvento.update({
                where: { id: item.id },
                data: { removidoNoAditivoId: aditivo.id },
                include: { servico: true, fornecedor: true },
            });
            await this.historicoAditivo(tx, item.eventoId, `Remoção do item "${nomeItem}" incluída no ${descricaoAditivo(aditivo.numero)}`, agora);
            return marcado;
        });
    }

    // Na fase de execução, preço e opções de um item já contratado mudam por aditivo: a mudança fica
    // guardada no aditivo pendente (ou cria um) e só vale quando a assinatura dele for confirmada.
    // `null` desfaz a mudança daquele campo; sem nada para mudar, a alteração sai do aditivo.
    private async alterarPorAditivo(
        item: { id: number; eventoId: number; removidoNoAditivoId: number | null },
        statusEvento: StatusEvento,
        mudanca: { preco?: number | null; opcoes?: OpcaoServico[] | null },
        observacao: string,
    ) {
        if (item.removidoNoAditivoId) throw new BadRequestException('Este serviço está marcado para remoção no aditivo pendente.');
        const pendente = await aditivoPendente(this.prisma, item.eventoId);
        if (pendente?.assinadoUrl) throw new BadRequestException(MSG_ADITIVO_ASSINADO);
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');

        await this.prisma.$transaction(async (tx) => {
            const chave = (aditivoId: number) => ({ aditivoId_itemEventoId: { aditivoId, itemEventoId: item.id } });
            const existente = pendente ? await tx.alteracaoItemAditivo.findUnique({ where: chave(pendente.id) }) : null;
            const precoUnitarioNovo = mudanca.preco !== undefined ? mudanca.preco : (existente?.precoUnitarioNovo ?? null);
            const alteraOpcoes = mudanca.opcoes !== undefined ? mudanca.opcoes !== null : (existente?.alteraOpcoes ?? false);
            const opcoesNovas = mudanca.opcoes !== undefined ? (mudanca.opcoes ?? []) : normalizarOpcoes(existente?.opcoesNovas);

            if (precoUnitarioNovo === null && !alteraOpcoes) {
                if (!existente || !pendente) return;
                await tx.alteracaoItemAditivo.delete({ where: { id: existente.id } });
                await this.historicoAditivo(tx, item.eventoId, `${observacao} (retirado do ${descricaoAditivo(pendente.numero)})`, agora);
                await this.descartarSeVazio(tx, pendente, agora);
                return;
            }
            const aditivo = await this.abrirAditivo(tx, pendente, { id: item.eventoId, status: statusEvento }, agora);
            const dados = { precoUnitarioNovo, alteraOpcoes, opcoesNovas: alteraOpcoes ? opcoesNovas : [] };
            await tx.alteracaoItemAditivo.upsert({
                where: chave(aditivo.id),
                create: { aditivoId: aditivo.id, itemEventoId: item.id, ...dados },
                update: dados,
            });
            await this.historicoAditivo(tx, item.eventoId, `${observacao} (no ${descricaoAditivo(aditivo.numero)})`, agora);
        });
        return this.prisma.itemEvento.findUnique({ where: { id: item.id }, include: { servico: true, fornecedor: true } });
    }

    // O administrador muda o preço em qualquer fase: na proposta ou com o evento finalizado, direto;
    // na execução, por aditivo (exceto itens incluídos pelo próprio aditivo pendente, que mudam direto).
    async alterarPreco(id: number, precoInformado: unknown) {
        this.exigirAdministrador();
        const preco = Number(precoInformado);
        if (!Number.isFinite(preco) || preco < 0) throw new BadRequestException('Informe um preço válido.');
        const precoUnitario = Number(preco.toFixed(2));
        const item = await this.prisma.itemEvento.findUnique({
            where: { id },
            include: { evento: { select: { status: true, quantidadeConvidados: true } } },
        });
        if (!item) throw new NotFoundException('Item não encontrado.');
        if (ehItemDeParcela(item)) throw new BadRequestException(MSG_AJUSTE_DE_PARCELA);
        const nomeItem = item.nome ?? item.descricao;

        if (EM_ADITIVO.includes(item.evento.status)) {
            const pendente = await aditivoPendente(this.prisma, item.eventoId);
            if (!pendente || item.aditivoId !== pendente.id) {
                const alteracao = pendente
                    ? await this.prisma.alteracaoItemAditivo.findUnique({
                          where: { aditivoId_itemEventoId: { aditivoId: pendente.id, itemEventoId: id } },
                      })
                    : null;
                const de = alteracao?.precoUnitarioNovo ?? item.precoUnitario;
                if (de === precoUnitario) {
                    return this.prisma.itemEvento.findUnique({ where: { id }, include: { servico: true, fornecedor: true } });
                }
                return this.alterarPorAditivo(
                    item,
                    item.evento.status,
                    { preco: precoUnitario === item.precoUnitario ? null : precoUnitario },
                    `Preço do item "${nomeItem}": R$ ${de.toFixed(2)} → R$ ${precoUnitario.toFixed(2)}`,
                );
            }
            if (pendente.assinadoUrl) throw new BadRequestException(MSG_ADITIVO_ASSINADO);
        }

        if (precoUnitario === item.precoUnitario) {
            return this.prisma.itemEvento.findUnique({ where: { id }, include: { servico: true, fornecedor: true } });
        }
        const [atualizado] = await this.prisma.$transaction([
            this.prisma.itemEvento.update({
                where: { id },
                data: { precoUnitario, total: totalDoItem(item, precoUnitario, item.evento.quantidadeConvidados) },
                include: { servico: true, fornecedor: true },
            }),
            this.prisma.historicoEvento.create({
                data: {
                    eventoId: item.eventoId,
                    usuarioId: this.casl.usuario.id,
                    statusNovo: item.evento.status,
                    observacao: `Item "${nomeItem}" alterado — Preço unitário: "${item.precoUnitario}" → "${precoUnitario}"`,
                    criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
                },
            }),
        ]);
        await recalcularValorEvento(this.prisma, item.eventoId);
        void this.avisarPrecoDoItem(item, item.precoUnitario, precoUnitario);
        return atualizado;
    }

    // Na execução, as opções de um item já contratado mudam por aditivo (as do aditivo pendente mudam direto).
    private async opcoesPorAditivo(item: { aditivoId: number | null; eventoId: number; evento: { status: StatusEvento } }) {
        if (!EM_ADITIVO.includes(item.evento.status)) return false;
        const pendente = await aditivoPendente(this.prisma, item.eventoId);
        if (pendente?.assinadoUrl) throw new BadRequestException(MSG_ADITIVO_ASSINADO);
        return !pendente || item.aditivoId !== pendente.id;
    }

    // Opções valendo no momento: as do aditivo pendente, se houver mudança lá, ou as do item.
    private async opcoesAtuais(item: { id: number; eventoId: number; opcoes: unknown }) {
        const pendente = await aditivoPendente(this.prisma, item.eventoId);
        const alteracao = pendente
            ? await this.prisma.alteracaoItemAditivo.findUnique({
                  where: { aditivoId_itemEventoId: { aditivoId: pendente.id, itemEventoId: item.id } },
              })
            : null;
        return normalizarOpcoes(alteracao?.alteraOpcoes ? alteracao.opcoesNovas : item.opcoes);
    }

    async desfazerRemocao(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("update","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        this.exigirClienteNoAditivo();
        const item = await this.prisma.itemEvento.findUnique({ where: { id } });
        if (!item) throw new UnauthorizedException("Item não encontrado");
        const pendente = await aditivoPendente(this.prisma, item.eventoId);
        if (!pendente || item.removidoNoAditivoId !== pendente.id) {
            throw new BadRequestException('Este serviço não está marcado para remoção.');
        }
        if (pendente.assinadoUrl) throw new BadRequestException(MSG_ADITIVO_ASSINADO);

        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        return this.prisma.$transaction(async (tx) => {
            const mantido = await tx.itemEvento.update({
                where: { id },
                data: { removidoNoAditivoId: null },
                include: { servico: true, fornecedor: true },
            });
            await this.historicoAditivo(
                tx,
                item.eventoId,
                `Remoção do item "${item.nome ?? item.descricao}" retirada do ${descricaoAditivo(pendente.numero)}`,
                agora,
            );
            await this.descartarSeVazio(tx, pendente, agora);
            return mantido;
        });
    }

    // ---- Opções do item (botão "Editar opções" no detalhe do evento) ----

    private async itemComOpcoes(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("update","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const item = await this.prisma.itemEvento.findUnique({
            where: { id },
            include: { servico: true, evento: { select: { clienteId: true, status: true } } },
        });
        if (!item) throw new NotFoundException('Item não encontrado.');
        if (normalizarOpcoes(item.servico?.opcoes).length === 0) {
            throw new BadRequestException('Este serviço não tem opções para escolher.');
        }
        return item;
    }

    private ehCliente() {
        return this.casl.usuario.papel === 'CLIENTE';
    }

    private exigirClienteDoEvento(item: { evento: { clienteId: number } }) {
        if (!this.ehCliente() || item.evento.clienteId !== this.casl.usuario.id) {
            throw new UnauthorizedException('Só o cliente do evento pode fazer isso.');
        }
    }

    private exigirClienteOuAdministrador(item: { evento: { clienteId: number } }) {
        if (this.casl.usuario.papel === 'ADMINISTRADOR') return;
        this.exigirClienteDoEvento(item);
    }

    private exigirAdministrador() {
        if (this.casl.usuario.papel !== 'ADMINISTRADOR') throw new UnauthorizedException('Processo não autorizado');
    }

    private salvarOpcoesDoItem(
        item: { id: number; eventoId: number; evento: { status: StatusEvento } },
        data: { opcoes?: OpcaoServico[]; opcoesSolicitadas?: SolicitacaoOpcao[] },
        observacao: string,
    ) {
        return this.prisma
            .$transaction([
                this.prisma.itemEvento.update({ where: { id: item.id }, data, include: { servico: true, fornecedor: true } }),
                this.prisma.historicoEvento.create({
                    data: {
                        eventoId: item.eventoId,
                        usuarioId: this.casl.usuario.id,
                        statusNovo: item.evento.status,
                        observacao,
                        criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
                    },
                }),
            ])
            .then(([atualizado]) => atualizado);
    }

    // Marca e desmarca opções entre as do serviço e as pedidas e aprovadas; pelo menos uma fica escolhida,
    // menos no aluguel do espaço, em que as opções são opcionais.
    async alterarOpcoes(id: number, nomes: unknown) {
        const item = await this.itemComOpcoes(id);
        this.exigirClienteOuAdministrador(item);
        const escolhidas = opcoesEscolhidas(catalogoDoItem(item), nomes);
        if (escolhidas.length === 0 && !ehAluguelDoEspaco(item)) throw new BadRequestException('Escolha pelo menos uma opção.');

        const listar = (opcoes: unknown) => normalizarOpcoes(opcoes).map((o) => o.nome).join(', ') || '—';
        if (await this.opcoesPorAditivo(item)) {
            const antes = listar(await this.opcoesAtuais(item));
            const depois = listar(escolhidas);
            if (antes === depois) {
                return this.prisma.itemEvento.findUnique({ where: { id }, include: { servico: true, fornecedor: true } });
            }
            return this.alterarPorAditivo(
                item,
                item.evento.status,
                { opcoes: listar(item.opcoes) === depois ? null : escolhidas },
                `Opções do item "${item.nome ?? item.descricao}": "${antes}" → "${depois}"`,
            );
        }
        const antes = listar(item.opcoes);
        const depois = listar(escolhidas);
        if (antes === depois) {
            return this.prisma.itemEvento.findUnique({ where: { id }, include: { servico: true, fornecedor: true } });
        }
        return this.salvarOpcoesDoItem(
            item,
            { opcoes: escolhidas },
            `Opções do item "${item.nome ?? item.descricao}" alteradas: "${antes}" → "${depois}"`,
        );
    }

    async solicitarOpcao(id: number, dados: { nome?: unknown; descricao?: unknown }) {
        const item = await this.itemComOpcoes(id);
        this.exigirClienteDoEvento(item);
        const nome = typeof dados?.nome === 'string' ? dados.nome.trim() : '';
        const descricao = typeof dados?.descricao === 'string' ? dados.descricao.trim() : '';
        if (nome.length < 2 || nome.length > 100) throw new BadRequestException('Informe o nome da opção (2 a 100 letras).');
        if (catalogoDoItem(item).some((o) => mesmoNome(o.nome, nome))) {
            throw new BadRequestException('Essa opção já existe neste item: é só marcá-la.');
        }
        const solicitacoes = lerSolicitacoes(item.opcoesSolicitadas);
        if (solicitacoes.some((s) => mesmoNome(s.nome, nome))) throw new BadRequestException('Você já pediu essa opção.');

        const nova: SolicitacaoOpcao = {
            nome,
            descricao,
            fotoUrl: null,
            status: 'PENDENTE',
            solicitadaEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
        };
        return this.salvarOpcoesDoItem(
            item,
            { opcoesSolicitadas: [...solicitacoes, nova] },
            `Opção "${nome}" solicitada para o item "${item.nome ?? item.descricao}"`,
        );
    }

    // O cliente cancela o próprio pedido; o administrador recusa. Só pedidos ainda pendentes.
    async removerSolicitacao(id: number, nome: string) {
        const item = await this.itemComOpcoes(id);
        this.exigirClienteOuAdministrador(item);
        const solicitacoes = lerSolicitacoes(item.opcoesSolicitadas);
        const pedido = solicitacoes.find((s) => mesmoNome(s.nome, nome) && s.status === 'PENDENTE');
        if (!pedido) throw new BadRequestException('Não há pedido pendente dessa opção.');
        const nomeItem = item.nome ?? item.descricao;
        return this.salvarOpcoesDoItem(
            item,
            { opcoesSolicitadas: solicitacoes.filter((s) => s !== pedido) },
            this.ehCliente()
                ? `Pedido da opção "${pedido.nome}" cancelado no item "${nomeItem}"`
                : `Opção "${pedido.nome}" recusada para o item "${nomeItem}"`,
        );
    }

    // Aprovada, a opção passa a valer para este item e já entra entre as escolhidas.
    async aprovarSolicitacao(id: number, nome: string) {
        this.exigirAdministrador();
        const item = await this.itemComOpcoes(id);
        const solicitacoes = lerSolicitacoes(item.opcoesSolicitadas);
        const pedido = solicitacoes.find((s) => mesmoNome(s.nome, nome) && s.status === 'PENDENTE');
        if (!pedido) throw new BadRequestException('Não há pedido pendente dessa opção.');
        const aprovadas = solicitacoes.map((s) => (s === pedido ? { ...s, status: 'APROVADA' as const } : s));
        if (await this.opcoesPorAditivo(item)) {
            // Na execução, a opção entra no catálogo do item na hora, mas só passa a ser escolhida pelo aditivo.
            await this.salvarOpcoesDoItem(
                item,
                { opcoesSolicitadas: aprovadas },
                `Opção "${pedido.nome}" aprovada para o item "${item.nome ?? item.descricao}"`,
            );
            const atuais = await this.opcoesAtuais(item);
            return this.alterarPorAditivo(
                item,
                item.evento.status,
                { opcoes: normalizarOpcoes([...atuais, { nome: pedido.nome, descricao: pedido.descricao, fotoUrl: pedido.fotoUrl }]) },
                `Opção "${pedido.nome}" incluída no item "${item.nome ?? item.descricao}"`,
            );
        }
        return this.salvarOpcoesDoItem(
            item,
            {
                opcoesSolicitadas: aprovadas,
                opcoes: normalizarOpcoes([
                    ...normalizarOpcoes(item.opcoes),
                    { nome: pedido.nome, descricao: pedido.descricao, fotoUrl: pedido.fotoUrl },
                ]),
            },
            `Opção "${pedido.nome}" aprovada e incluída no item "${item.nome ?? item.descricao}"`,
        );
    }

    // O administrador coloca ou troca a foto de uma opção pedida (pendente ou aprovada); null tira a foto.
    async fotoDaSolicitacao(id: number, nome: string, fotoUrl: unknown) {
        this.exigirAdministrador();
        const item = await this.itemComOpcoes(id);
        if (fotoUrl !== null && (typeof fotoUrl !== 'string' || !/^https?:\/\//.test(fotoUrl))) {
            throw new BadRequestException('Foto inválida.');
        }
        const solicitacoes = lerSolicitacoes(item.opcoesSolicitadas);
        const pedido = solicitacoes.find((s) => mesmoNome(s.nome, nome));
        if (!pedido) throw new BadRequestException('Essa opção não foi pedida neste item.');
        return this.salvarOpcoesDoItem(
            item,
            {
                opcoesSolicitadas: solicitacoes.map((s) => (s === pedido ? { ...s, fotoUrl } : s)),
                // Se já estiver entre as escolhidas, a foto muda lá também.
                opcoes: normalizarOpcoes(item.opcoes).map((o) => (mesmoNome(o.nome, pedido.nome) ? { ...o, fotoUrl } : o)),
            },
            `Foto da opção "${pedido.nome}" do item "${item.nome ?? item.descricao}" ${fotoUrl ? 'atualizada' : 'removida'}`,
        );
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.itemEvento.findMany(
            {include:{servico:true,fornecedor:true}}
        );
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.itemEvento.findUnique({ where: { id },
            include:{servico:true,fornecedor:true}
         });
    }

    async findByEvento(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.itemEvento.findMany({ where: { eventoId } });
    }

    async update(id: number, data: CreateItemEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const atual = await this.prisma.itemEvento.findUnique({ where: { id }, include: { servico: true } });
        if (!atual) {
            throw new UnauthorizedException("Item não encontrado");
        }
        if (ehItemDeParcela(atual)) throw new BadRequestException(MSG_AJUSTE_DE_PARCELA);
        const regra = regraQuantidade(atual.servico);
        if (regra) {
            if (!regra.escolheQtd && data.quantidade !== undefined && Number(data.quantidade) !== atual.quantidade) {
                throw new BadRequestException('Este serviço não permite escolher a quantidade.');
            }
            data = { ...data, unidade: regra.unidade };
        }
        if (data.opcoes !== undefined) data = { ...data, opcoes: opcoesEscolhidas(catalogoDoItem(atual), data.opcoes) };
        const { servico: _servico, ...atualSemServico } = atual;
        const evento = await this.prisma.evento.findUnique({ where: { id: atual.eventoId }, select: { status: true } });
        const descricaoAlteracoes = descreverAlteracoesItem(atualSemServico, data);

        const [item] = await this.prisma.$transaction([
            this.prisma.itemEvento.update({ where: { id }, data, include: { servico: true, fornecedor: true } }),
            ...(descricaoAlteracoes && evento
                ? [
                      this.prisma.historicoEvento.create({
                          data: {
                              eventoId: atual.eventoId,
                              usuarioId: this.casl.usuario.id,
                              statusNovo: evento.status,
                              observacao: `Item "${atual.nome ?? atual.descricao}" alterado — ${descricaoAlteracoes}`,
                              criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
                          },
                      }),
                  ]
                : []),
        ]);
        await recalcularValorEvento(this.prisma, atual.eventoId);
        if (data.precoUnitario !== undefined && Number(data.precoUnitario) !== atual.precoUnitario) {
            void this.avisarPrecoDoItem(atual, atual.precoUnitario, Number(data.precoUnitario));
        }
        return item;
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","ItemEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const atual = await this.prisma.itemEvento.findUnique({ where: { id }, include: { servico: true } });
        if (!atual) {
            throw new UnauthorizedException("Item não encontrado");
        }
        if (ehItemDeParcela(atual)) throw new BadRequestException(MSG_AJUSTE_DE_PARCELA);
        if (ehAluguelDoEspaco(atual)) {
            throw new BadRequestException("Não é possível remover o item 'Aluguel do espaço' do evento.");
        }
        const evento = await this.prisma.evento.findUnique({ where: { id: atual.eventoId }, select: { status: true } });
        if (evento && EM_ADITIVO.includes(evento.status)) {
            const { servico: _servico, ...item } = atual;
            return this.removerPorAditivo(item, evento.status);
        }
        const [item] = await this.prisma.$transaction([
            this.prisma.itemEvento.delete({ where: { id } }),
            ...(evento
                ? [
                      this.prisma.historicoEvento.create({
                          data: {
                              eventoId: atual.eventoId,
                              usuarioId: this.casl.usuario.id,
                              statusNovo: evento.status,
                              observacao: `Item removido: ${atual.nome ?? atual.descricao}`,
                              criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
                          },
                      }),
                  ]
                : []),
        ]);
        await recalcularValorEvento(this.prisma, atual.eventoId);
        return item;
    }
}
