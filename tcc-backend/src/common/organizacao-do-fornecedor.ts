import { UnauthorizedException } from '@nestjs/common';
import type { Usuario } from '@prisma/client';

// O guard carrega o usuário com os vínculos, mas o tipo do Express é só o Usuario.
type UsuarioComVinculos = Usuario & { vinculos?: { organizacaoId: number }[] };

export function organizacaoDoUsuario(usuario: Usuario) {
    return (usuario as UsuarioComVinculos).vinculos?.[0]?.organizacaoId;
}

// O fornecedor só mexe em serviços e estoque da própria organização; os demais papéis seguem as permissões normais.
export function exigirOrganizacaoDoFornecedor(usuario: Usuario, organizacaoId: number | null | undefined) {
    if (usuario.papel !== 'FORNECEDOR') return;
    const propria = organizacaoDoUsuario(usuario);
    if (propria === undefined || propria !== Number(organizacaoId)) {
        throw new UnauthorizedException('Processo não autorizado');
    }
}

// Filtro para as listagens gerais: o fornecedor só enxerga a própria organização.
export function filtroDaOrganizacaoDoFornecedor(usuario: Usuario) {
    return usuario.papel === 'FORNECEDOR' ? { organizacaoId: organizacaoDoUsuario(usuario) ?? -1 } : {};
}
