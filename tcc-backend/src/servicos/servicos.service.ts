import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { CreateServicoDto } from './dto/servicos.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { WhatsappService } from 'src/whatsapp/whatsapp.service';
import { normalizarOpcoes } from 'src/common/opcoes';
import { exigirOrganizacaoDoFornecedor, filtroDaOrganizacaoDoFornecedor } from 'src/common/organizacao-do-fornecedor';

const LINK_ENCOMENDAR = 'localhost:5173/encomendar-evento';

const formatarPreco = (valor: number) => `R$ ${valor.toFixed(2).replace('.', ',')}`;

// Só serviços com quantidade escolhida guardam unidade; os demais recebem "".
// As opções são limpas aqui também (sem nome vazio ou repetido).
function normalizarQuantidade<T extends Partial<CreateServicoDto>>(dado: T): T {
    if (dado.opcoes !== undefined) dado = { ...dado, opcoes: normalizarOpcoes(dado.opcoes) };
    if (dado.vaiEscolherQtd === undefined) return dado;
    if (!dado.vaiEscolherQtd) return { ...dado, unidade: '' };
    if (dado.porPessoa) {
        throw new BadRequestException('Um serviço por pessoa não pode ter a quantidade escolhida.');
    }
    const unidade = dado.unidade?.trim();
    if (!unidade) {
        throw new BadRequestException('Informe a unidade do serviço com quantidade escolhida.');
    }
    return { ...dado, unidade };
}

@Injectable()
export class ServService {
    private supabase!: SupabaseClient;
    constructor(private prisma: PrismaService,
        private casl:CaslAbilityService,
        private whatsapp: WhatsappService
    ) {
        if (!process.env.SUPABASE_URL || !process.env.SERVICE_ROLE || !process.env.SUPABASE_PUBLISHABLE_KEY) {
        console.error(' ERRO CRÍTICO: Variáveis do Supabase não encontradas no .env!');
    }
        this.supabase = createClient(process.env.SUPABASE_URL!, 
            process.env.SERVICE_ROLE!);
    }

    private async comUnidadeDoEstoque(dado: CreateServicoDto, servicoId?: number): Promise<CreateServicoDto> {
        if (!dado.vaiEscolherQtd) return dado;
        const itemEstoque = dado.itemEstoqueId
            ? await this.prisma.itemEstoque.findUnique({ where: { id: dado.itemEstoqueId }, select: { unidade: true } })
            : servicoId
                ? await this.prisma.itemEstoque.findFirst({ where: { servicos: { some: { id: servicoId } } }, select: { unidade: true } })
                : null;
        return itemEstoque ? { ...dado, unidade: itemEstoque.unidade } : dado;
    }

    // O fornecedor só liga o serviço a itens de estoque da própria organização.
    private async exigirEstoqueDoFornecedor(itemEstoqueId?: number | null) {
        if (!itemEstoqueId || this.casl.usuario.papel !== 'FORNECEDOR') return;
        const item = await this.prisma.itemEstoque.findUnique({ where: { id: itemEstoqueId }, select: { organizacaoId: true } });
        exigirOrganizacaoDoFornecedor(this.casl.usuario, item?.organizacaoId);
    }

    private async avisarNovidade(montarMensagem: (nome: string) => string) {
        try {
            const usuarios = await this.prisma.usuario.findMany({
                where: { vaiReceberNovidades: true },
                select: { nome: true, contato: true, whatsappJid: true },
            });
            const envios = await Promise.allSettled(
                usuarios.map((u) => this.whatsapp.enviarParaUsuario(u, montarMensagem(u.nome))),
            );
            envios.forEach((envio) => {
                if (envio.status === 'rejected') console.error('Erro ao enviar novidade por WhatsApp:', envio.reason);
            });
        } catch (error) {
            console.error('Erro ao avisar novidade por WhatsApp:', error);
        }
    }

    private avisarNovoServico(nomeServico: string) {
        void this.avisarNovidade((nome) =>
            `Olá ${nome}, recebemos aqui um novo serviço de ${nomeServico} imperdível para seu evento 😄😁😊 venha agendar um evento conosco para conferir, ${LINK_ENCOMENDAR}`,
        );
    }

    // Avisa todos os inscritos em novidades; a mudança no preço dos itens de cada evento é avisada à parte.
    private avisarMudancaDePreco(nomeServico: string, precoAnterior: number, precoNovo: number) {
        if (precoNovo < precoAnterior) {
            const porcentagem = Math.round(((precoAnterior - precoNovo) / precoAnterior) * 100);
            void this.avisarNovidade((nome) =>
                `Olá ${nome}, o serviço ${nomeServico} está com um preço imperdível, ${porcentagem}% de desconto! 😮😲😱 venha agendar um evento conosco para conferir, ${LINK_ENCOMENDAR}`,
            );
            return;
        }
        void this.avisarNovidade((nome) =>
            `Olá ${nome}, o preço do serviço ${nomeServico} foi atualizado de ${formatarPreco(precoAnterior)} para ${formatarPreco(precoNovo)}. Venha agendar um evento conosco, ${LINK_ENCOMENDAR}`,
        );
    }

    async create(data: CreateServicoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Servico"))throw new UnauthorizedException("Processo não autorizado");
        exigirOrganizacaoDoFornecedor(this.casl.usuario, data.organizacaoId);
        await this.exigirEstoqueDoFornecedor(data.itemEstoqueId);
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const { itemEstoqueId, ...resto } = normalizarQuantidade(await this.comUnidadeDoEstoque(data));
        const serv = await this.prisma.servico.create({
            data: {
                ...resto,
                criadoEm: agora,
                atualizadoEm: agora,
                ...(itemEstoqueId ? { itemEstoque: { connect: { id: itemEstoqueId } } } : {}),
            },
        });
        this.avisarNovoServico(data.nome);
        return serv;
    }

    async createMany(data: CreateServicoDto[]) {
        const perm = this.casl.ability;
        if(!perm.can("create","Servico"))throw new UnauthorizedException("Processo não autorizado");
        for (const d of data) {
            exigirOrganizacaoDoFornecedor(this.casl.usuario, d.organizacaoId);
            await this.exigirEstoqueDoFornecedor(d.itemEstoqueId);
        }
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const dados = await Promise.all(data.map((d) => this.comUnidadeDoEstoque(d)));
        const servicos = await this.prisma.$transaction(
            dados.map(normalizarQuantidade).map(({ itemEstoqueId, ...resto }) =>
                this.prisma.servico.create({
                    data: {
                        ...resto,
                        criadoEm: agora,
                        atualizadoEm: agora,
                        ...(itemEstoqueId ? { itemEstoque: { connect: { id: itemEstoqueId } } } : {}),
                    },
                }),
            ),
        );
        // Um único aviso por lote, para não mandar uma mensagem por serviço criado.
        if (servicos.length > 0) this.avisarNovoServico(data[0].nome);
        return servicos;
    }

    private comFlagDeEstoque<T extends { itemEstoque?: { id: number }[] }>(servico: T) {
        return { ...servico, controlaEstoque: (servico.itemEstoque?.length ?? 0) > 0 };
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","Servico"))throw new UnauthorizedException("Processo não autorizado");
        const servicos = await this.prisma.servico.findMany(
      {where: filtroDaOrganizacaoDoFornecedor(this.casl.usuario),
        include: {
            organizacao:true,
            itemEstoque: { select: { id: true, unidade: true } },
            }

        });
        return servicos.map((s) => this.comFlagDeEstoque(s));
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Servico"))throw new UnauthorizedException("Processo não autorizado");
        const servico = await this.prisma.servico.findUnique({
            where: { id },
            include: { itemEstoque: { select: { id: true, unidade: true } } },
        });
        if (servico) exigirOrganizacaoDoFornecedor(this.casl.usuario, servico.organizacaoId);
        return servico ? this.comFlagDeEstoque(servico) : servico;
    }

    async findByOrganizacao(organizacaoId: number) {
        const perm = this.casl.ability;
                if(!perm.can("read","Servico")){
                    throw new UnauthorizedException("Processo não autorizado")
                }
        exigirOrganizacaoDoFornecedor(this.casl.usuario, organizacaoId);
        const servicos = await this.prisma.servico.findMany({
            where: { organizacaoId },
            include: { itemEstoque: { select: { id: true, unidade: true } } },
        });
        return servicos.map((s) => this.comFlagDeEstoque(s));
    }

    async delete(id: number) {
        try {
                    const perm = this.casl.ability;
                        if(!perm.can("delete","Servico")){
                            throw new UnauthorizedException("Processo não autorizado")
                        }
                const item = await this.prisma.servico.findUnique({ where: { id } });
                if (!item) throw new Error('Servico não encontrado no banco');
                exigirOrganizacaoDoFornecedor(this.casl.usuario, item.organizacaoId);

                // Fotos das opções saem junto: os itens de evento que as usavam também são excluídos abaixo.
                for (const opcao of normalizarOpcoes(item.opcoes)) {
                    const partes = opcao.fotoUrl?.split('/storage/v1/object/public/') ?? [];
                    if (partes.length < 2) continue;
                    const barra = partes[1].indexOf('/');
                    const { error } = await this.supabase.storage
                        .from(partes[1].substring(0, barra))
                        .remove([partes[1].substring(barra + 1)]);
                    if (error) console.error('Erro ao deletar a foto da opção do Supabase:', error.message);
                }
        
                if (item.fotoUrl) {
                    const urlParts = item.fotoUrl.split('/storage/v1/object/public/');
                    
                    if (urlParts.length >= 2) {
                        const caminhoTotal = urlParts[1];
                        const barra = caminhoTotal.indexOf('/');
                        const bucket = caminhoTotal.substring(0, barra);
                        const caminho = caminhoTotal.substring(barra + 1);
                        console.log(`[DEBUG] Bucket: ${bucket}, Caminho: ${caminho}`);
                        const { data, error } = await this.supabase.storage.from(bucket).remove([caminho]);
                        if (error) {
                            throw new Error(`Erro ao deletar a foto do Supabase: ${error.message}`);
                        }
                        console.log('Resultado da remoção da foto:', data);
        
                    }  
                } 
        
                const itensEvento = await this.prisma.itemEvento.findMany({
                    where: { servicoId: id },
                    include: { evento: { select: { status: true } } },
                });
                const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');

                const [, , itemDeletado] = await this.prisma.$transaction([
                    this.prisma.historicoEvento.createMany({
                        data: itensEvento.map((ie) => ({
                            eventoId: ie.eventoId,
                            usuarioId: this.casl.usuario.id,
                            statusNovo: ie.evento.status,
                            observacao: `Item removido: "${ie.nome ?? ie.descricao}" (serviço "${item.nome}" foi excluído)`,
                            criadoEm: agora,
                        })),
                    }),
                    this.prisma.itemEvento.deleteMany({ where: { servicoId: id } }),
                    this.prisma.servico.delete({ where: { id } }),
                ]);
                return {
                    sucesso: true,
                    itemDeletado,
                    itensEventoRemovidos: itensEvento.length,
                };
        
            } catch (error: any) {
                console.error('[DEBUG CATCH]:', error);
                throw new BadRequestException(`Erro ao deletar: ${error?.message || error}`);
            }
    }

    async update(id: number, data: CreateServicoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Servico"))throw new UnauthorizedException("Processo não autorizado");
        const anterior = await this.prisma.servico.findUnique({ where: { id }, select: { precoBase: true, organizacaoId: true } });
        if (anterior) exigirOrganizacaoDoFornecedor(this.casl.usuario, anterior.organizacaoId);
        if (data.organizacaoId !== undefined) exigirOrganizacaoDoFornecedor(this.casl.usuario, data.organizacaoId);
        await this.exigirEstoqueDoFornecedor(data.itemEstoqueId);
        const { itemEstoqueId, ...resto } = normalizarQuantidade(await this.comUnidadeDoEstoque(data, id));
        const serv = await this.prisma.servico.update({
            where: { id },
            data: {
                ...resto,
                ...(itemEstoqueId ? { itemEstoque: { connect: { id: itemEstoqueId } } } : {}),
            },
        });
        // Só avisa quando havia e continua havendo preço (sair de/entrar em "a combinar" não gera aviso).
        if (anterior?.precoBase != null && serv.precoBase != null && serv.precoBase !== anterior.precoBase) {
            this.avisarMudancaDePreco(serv.nome, anterior.precoBase, serv.precoBase);
        }
        return serv;
    }

    async deleteAll() {
        const perm = this.casl.ability;
        if(!perm.can("delete","Servico"))throw new UnauthorizedException("Processo não autorizado");
        return await this.prisma.servico.deleteMany({ where: filtroDaOrganizacaoDoFornecedor(this.casl.usuario) });
    }
}
