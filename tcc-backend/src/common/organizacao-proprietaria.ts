import { PrismaService } from 'src/prisma/prisma.service';
import { Usuario } from '@prisma/client';

export const ORGANIZACAO_PROPRIETARIA_ID = 1;

export async function usuarioPertenceAOrganizacaoProprietaria(prisma: PrismaService, usuario: Usuario) {
    if (usuario.papel === 'ADMINISTRADOR') return true;
    const vinculo = await prisma.usuarioOrganizacao.findFirst({
        where: { usuarioId: usuario.id, organizacaoId: ORGANIZACAO_PROPRIETARIA_ID, status: 'ATIVO' },
    });
    return Boolean(vinculo);
}
