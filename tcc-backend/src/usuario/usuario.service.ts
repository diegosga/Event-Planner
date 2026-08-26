import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { UsuarioResponseDto, UsuarioOrganizacaoResponseDto } from './dto/usuario.dto';
import dayjs from 'dayjs';

@Injectable()
export class UsuarioService {
    constructor(private prisma: PrismaService) {}

    async criarVinculo(data: UsuarioOrganizacaoResponseDto) {
        const vinculo = await this.prisma.usuarioOrganizacao.create({ data });
        return vinculo;
    }

    async criarConta(data: UsuarioResponseDto) {
        const senhaHash = await bcrypt.hash(data.senhaHash, 12);
        data.senhaHash = senhaHash;
        data.criadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
        data.atualizadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const novaConta = await this.prisma.usuario.create({ data });
        return novaConta;
    }

    async findAll() {
        return this.prisma.usuario.findMany();
    }

    async findOne(id: number) {
        return this.prisma.usuario.findUnique({ where: { id } });
    }

    async update(id: number, data: UsuarioResponseDto) {
        return this.prisma.usuario.update({ where: { id }, data });
    }

    async delete(id: number) {
        return this.prisma.usuario.delete({ where: { id } });
    }
}
