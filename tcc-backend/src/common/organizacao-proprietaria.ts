import { PrismaService } from 'src/prisma/prisma.service';
import { Usuario } from '@prisma/client';

// Organização que administra a plataforma/eventos — algumas informações
// (ex.: histórico do evento) só ficam visíveis para quem trabalha nela.
export const ORGANIZACAO_PROPRIETARIA_ID = 1;

export async function usuarioPertenceAOrganizacaoProprietaria(prisma: PrismaService, usuario: Usuario) {
    if (usuario.papel === 'ADMINISTRADOR') return true;
    const vinculo = await prisma.usuarioOrganizacao.findFirst({
        where: { usuarioId: usuario.id, organizacaoId: ORGANIZACAO_PROPRIETARIA_ID, status: 'ATIVO' },
    });
    return Boolean(vinculo);
}
