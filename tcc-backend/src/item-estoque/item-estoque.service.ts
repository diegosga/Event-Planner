import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateItemEstoqueDto } from './dto/item-estoque.dto';
import dayjs from 'dayjs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { exigirOrganizacaoDoFornecedor, filtroDaOrganizacaoDoFornecedor } from 'src/common/organizacao-do-fornecedor';

@Injectable()
export class ItemEstoqueService {
    private supabase!: SupabaseClient;
    constructor(private prisma: PrismaService, 
            private casl:CaslAbilityService
        ) {
        if (!process.env.SUPABASE_URL || !process.env.SERVICE_ROLE || !process.env.SUPABASE_PUBLISHABLE_KEY) {
        console.error('Variáveis do Supabase não encontradas no .env!');
    }
        this.supabase = createClient(process.env.SUPABASE_URL!, 
            process.env.SERVICE_ROLE!);

    }

    async create(data: CreateItemEstoqueDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","ItemEstoque")){
                throw new UnauthorizedException("Processo não autorizado")
            }
        exigirOrganizacaoDoFornecedor(this.casl.usuario, data.organizacaoId);
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const item = await this.prisma.itemEstoque.create({ data: { ...data, criadoEm: agora, atualizadoEm: agora } });

        if (item.quantidadeTotal > 0) {
            await this.prisma.movimentacaoEstoque.create({
                data: {
                    itemEstoqueId: item.id,
                    nomeItem: item.nome,
                    unidadeItem: item.unidade,
                    organizacaoId: item.organizacaoId,
                    tipo: 'ENTRADA',
                    quantidade: item.quantidadeTotal,
                    usuarioId: this.casl.usuario?.id,
                    observacao: 'Cadastro inicial do item',
                    criadoEm: agora,
                },
            });
        }

        return item;
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","ItemEstoque")){
            throw new UnauthorizedException("Processo não autorizado")
            }
        return this.prisma.itemEstoque.findMany({ where: filtroDaOrganizacaoDoFornecedor(this.casl.usuario) });
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
                if(!perm.can("read","ItemEstoque")){
                    throw new UnauthorizedException("Processo não autorizado")
                }
        const item = await this.prisma.itemEstoque.findUnique({ where: { id } });
        if (item) exigirOrganizacaoDoFornecedor(this.casl.usuario, item.organizacaoId);
        return item;
    }

    async findByOrganizacao(organizacaoId: number) {
        const perm = this.casl.ability;
                if(!perm.can("read","ItemEstoque")){
                    throw new UnauthorizedException("Processo não autorizado")
                }
        exigirOrganizacaoDoFornecedor(this.casl.usuario, organizacaoId);
        return this.prisma.itemEstoque.findMany({ where: { organizacaoId } });
    }

    async findMovimentacoesByOrganizacao(organizacaoId: number) {
        const perm = this.casl.ability;
                if(!perm.can("read","ItemEstoque")){
                    throw new UnauthorizedException("Processo não autorizado")
                }
        exigirOrganizacaoDoFornecedor(this.casl.usuario, organizacaoId);
        return this.prisma.movimentacaoEstoque.findMany({
            where: { organizacaoId },
            include: {
                itemEstoque: { select: { id: true, nome: true, unidade: true } },
                usuario: { select: { id: true, nome: true } },
            },
            orderBy: { id: 'desc' },
        });
    }

    async update(id: number, data: CreateItemEstoqueDto) {
        const perm = this.casl.ability;
                if(!perm.can("update","ItemEstoque")){
                    throw new UnauthorizedException("Processo não autorizado")
                }
        const itemAtual = await this.prisma.itemEstoque.findUnique({ where: { id } });
        if (!itemAtual) {
            throw new BadRequestException('Item não encontrado');
        }
        exigirOrganizacaoDoFornecedor(this.casl.usuario, itemAtual.organizacaoId);
        if (data.organizacaoId !== undefined) exigirOrganizacaoDoFornecedor(this.casl.usuario, data.organizacaoId);

        const item = await this.prisma.itemEstoque.update({ where: { id }, data });

        const delta = item.quantidadeTotal - itemAtual.quantidadeTotal;
        if (delta !== 0) {
            await this.prisma.movimentacaoEstoque.create({
                data: {
                    itemEstoqueId: item.id,
                    nomeItem: item.nome,
                    unidadeItem: item.unidade,
                    organizacaoId: item.organizacaoId,
                    tipo: delta > 0 ? 'ENTRADA' : 'SAIDA',
                    quantidade: Math.abs(delta),
                    usuarioId: this.casl.usuario?.id,
                    criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
                },
            });
        }

        return item;
    }

    async delete(id: number) {
        try {
            const perm = this.casl.ability;
                if(!perm.can("delete","ItemEstoque")){
                    throw new UnauthorizedException("Processo não autorizado")
                }
        const item = await this.prisma.itemEstoque.findUnique({ where: { id } });
        if (!item) throw new Error('Item não encontrado no banco');
        exigirOrganizacaoDoFornecedor(this.casl.usuario, item.organizacaoId);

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

        // A remoção entra no histórico como saída de toda a quantidade; ao apagar o item,
        // as movimentações dele ficam sem o vínculo, mas com o nome e a unidade guardados.
        const [, itemDeletado] = await this.prisma.$transaction([
            this.prisma.movimentacaoEstoque.create({
                data: {
                    itemEstoqueId: item.id,
                    nomeItem: item.nome,
                    unidadeItem: item.unidade,
                    organizacaoId: item.organizacaoId,
                    tipo: 'SAIDA',
                    quantidade: item.quantidadeTotal,
                    usuarioId: this.casl.usuario?.id,
                    observacao: 'Item removido do estoque',
                    criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
                },
            }),
            this.prisma.itemEstoque.delete({ where: { id } }),
        ]);
        return {
            sucesso: true,
            itemDeletado,
        };

    } catch (error: any) {
        console.error('[DEBUG CATCH]:', error);
        throw new BadRequestException(`Erro ao deletar: ${error?.message || error}`);
    }
}


}
