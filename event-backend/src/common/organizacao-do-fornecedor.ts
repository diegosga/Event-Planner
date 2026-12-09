import { UnauthorizedException } from '@nestjs/common';
import type { Usuario } from '@prisma/client';

type UsuarioComVinculos = Usuario & { vinculos?: { organizacaoId: number }[] };

export function organizacaoDoUsuario(usuario: Usuario) {
    return (usuario as UsuarioComVinculos).vinculos?.[0]?.organizacaoId;
}

export function exigirOrganizacaoDoFornecedor(usuario: Usuario, organizacaoId: number | null | undefined) {
    if (usuario.papel !== 'FORNECEDOR') return;
    const propria = organizacaoDoUsuario(usuario);
    if (propria === undefined || propria !== Number(organizacaoId)) {
        throw new UnauthorizedException('Processo não autorizado');
    }
}

export function filtroDaOrganizacaoDoFornecedor(usuario: Usuario) {
    return usuario.papel === 'FORNECEDOR' ? { organizacaoId: organizacaoDoUsuario(usuario) ?? -1 } : {};
}
