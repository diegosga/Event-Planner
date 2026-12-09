import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const BUCKET_CONTRATOS = 'Contrato';
const VALIDADE_LINK_SEGUNDOS = 30 * 24 * 60 * 60;

let cliente: SupabaseClient | null = null;

function storage(bucket = BUCKET_CONTRATOS) {
    cliente ??= createClient(process.env.SUPABASE_URL!, process.env.SERVICE_ROLE!);
    return cliente.storage.from(bucket);
}

export async function enviarDocumentoHtml(pasta: string, html: string, nomeDocumento: string) {
    const caminho = `${pasta}/${Date.now()}.html`;
    const { error } = await storage().upload(caminho, Buffer.from(html, 'utf8'), {
        contentType: 'text/html;charset=utf-8',
        upsert: true,
    });
    if (error) throw new InternalServerErrorException(`Falha ao salvar o ${nomeDocumento}: ${error.message}`);
    const { data, error: erroLink } = await storage().createSignedUrl(caminho, VALIDADE_LINK_SEGUNDOS);
    if (erroLink || !data) {
        throw new InternalServerErrorException(`Falha ao gerar o link do ${nomeDocumento}: ${erroLink?.message}`);
    }
    return data.signedUrl;
}

const BUCKETS_DE_ARQUIVOS = [BUCKET_CONTRATOS, 'Comprovantes'];
const EXTENSAO_POR_TIPO: Record<string, string> = {
    'application/pdf': 'pdf',
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'text/html': 'html',
};

export async function enviarArquivo(bucket: string, pasta: string, arquivo: { buffer: Buffer; mimetype: string }) {
    if (!BUCKETS_DE_ARQUIVOS.includes(bucket)) throw new BadRequestException('Destino do arquivo inválido.');
    if (!/^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/.test(pasta)) throw new BadRequestException('Pasta do arquivo inválida.');
    const tipo = arquivo.mimetype.split(';')[0].trim().toLowerCase();
    const extensao = EXTENSAO_POR_TIPO[tipo];
    if (!extensao) throw new BadRequestException('Formato de arquivo inválido. Envie imagem (PNG/JPG/WEBP), PDF ou HTML.');

    const caminho = `${pasta}/${Date.now()}.${extensao}`;
    const { error } = await storage(bucket).upload(caminho, arquivo.buffer, { contentType: tipo, upsert: true });
    if (error) throw new InternalServerErrorException(`Falha no upload: ${error.message}`);
    const { data, error: erroLink } = await storage(bucket).createSignedUrl(caminho, VALIDADE_LINK_SEGUNDOS);
    if (erroLink || !data) throw new InternalServerErrorException(`Falha ao gerar o link do arquivo: ${erroLink?.message}`);
    return data.signedUrl;
}
