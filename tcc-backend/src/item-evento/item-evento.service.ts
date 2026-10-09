import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateItemEventoDto } from './dto/item-evento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { recalcularValorEvento } from 'src/common/valor-evento';
import { Servico } from '@prisma/client';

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


@Injectable()
export class ItemEventoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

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
        const regra = regraQuantidade(servico);
        if (regra) {
            data = { ...data, unidade: regra.unidade, quantidade: regra.escolheQtd ? data.quantidade : 1 };
        }

        const total = data.unidade === "por pessoa"
            ? data.precoUnitario * evento.quantidadeConvidados
            : regra && !regra.escolheQtd ? data.precoUnitario : data.total;
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');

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
                    observacao: `Item adicionado: ${data.nome ?? data.descricao} (${data.quantidade>1 ? ` qtd ${data.quantidade} ${data.unidade},` : ''} R$ ${total.toFixed(2)}); ${data.descricao!=="" ? `Descrição do item: "${data.descricao}"` : ''}`,
                    criadoEm: agora,
                },
            }),
        ]);
        await recalcularValorEvento(this.prisma, data.eventoId);
        return item;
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
        const regra = regraQuantidade(atual.servico);
        if (regra) {
            if (!regra.escolheQtd && data.quantidade !== undefined && Number(data.quantidade) !== atual.quantidade) {
                throw new BadRequestException('Este serviço não permite escolher a quantidade.');
            }
            data = { ...data, unidade: regra.unidade };
        }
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
        if (atual.nome === "Aluguel do Espaço" || atual.servico?.nome === "Aluguel do Espaço") {
            throw new BadRequestException("Não é possível remover o item 'Aluguel do espaço' do evento.");
        }
        const evento = await this.prisma.evento.findUnique({ where: { id: atual.eventoId }, select: { status: true } });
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
