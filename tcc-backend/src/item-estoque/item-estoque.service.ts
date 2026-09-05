import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateItemEstoqueDto } from './dto/item-estoque.dto';
import dayjs from 'dayjs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class ItemEstoqueService {
    private supabase!: SupabaseClient;
    constructor(private prisma: PrismaService) {
        if (!process.env.SUPABASE_URL || !process.env.SERVICE_ROLE || !process.env.SUPABASE_PUBLISHABLE_KEY) {
        console.error('❌ ERRO CRÍTICO: Variáveis do Supabase não encontradas no .env!');
    }
        this.supabase = createClient(process.env.SUPABASE_URL!, 
            process.env.SERVICE_ROLE!);

    }

    async create(data: CreateItemEstoqueDto) {
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        return this.prisma.itemEstoque.create({ data: { ...data, criadoEm: agora, atualizadoEm: agora } });
    }

    async findAll() {
        return this.prisma.itemEstoque.findMany();
    }

    async findOne(id: number) {
        return this.prisma.itemEstoque.findUnique({ where: { id } });
    }

    async findByOrganizacao(organizacaoId: number) {
        return this.prisma.itemEstoque.findMany({ where: { organizacaoId } });
    }

    async update(id: number, data: CreateItemEstoqueDto) {
        return this.prisma.itemEstoque.update({ where: { id }, data });
    }

    async delete(id: number) {
        try {
        const item = await this.prisma.itemEstoque.findUnique({ where: { id } });
        if (!item) throw new Error('Item não encontrado no banco');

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

        const itemDeletado = await this.prisma.itemEstoque.delete({ where: { id } });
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
