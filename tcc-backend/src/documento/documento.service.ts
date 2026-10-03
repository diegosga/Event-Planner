import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateDocumentoDto } from './dto/documento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

@Injectable()
export class DocumentoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    async create(data: CreateDocumentoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Documento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.documento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } });
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","Documento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.documento.findMany();
    }

    // Hub de documentos, acessível só por Administrador e Cliente.
    // ADMINISTRADOR -> todos os documentos.
    // CLIENTE -> os que enviou + os com visibilidade CLIENTE dos próprios eventos.
    async findVisiveis() {
        const perm = this.casl.ability;
        const usuario = this.casl.usuario;
        if(!perm.can("read","Documento") || (usuario.papel !== "ADMINISTRADOR" && usuario.papel !== "CLIENTE")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const where: Prisma.DocumentoWhereInput =
            usuario.papel === "CLIENTE"
                ? {
                      OR: [
                          { enviadoPorId: usuario.id },
                          { visibilidade: { has: "CLIENTE" }, evento: { clienteId: usuario.id } },
                      ],
                  }
                : {};
        return this.prisma.documento.findMany({
            where,
            include: {
                evento: { select: { id: true, nome: true, dataEvento: true } },
                tarefa: { select: { id: true, descricao: true } },
                enviadoPor: { select: { id: true, nome: true, papel: true } },
            },
            orderBy: { id: 'desc' },
        });
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Documento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.documento.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Documento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.documento.findMany({ where: { eventoId } });
    }

    async findByTarefa(tarefaId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Documento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.documento.findMany({ where: { tarefaId } });
    }

    async update(id: number, data: CreateDocumentoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Documento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.documento.update({ where: { id }, data });
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Documento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const documento = await this.prisma.documento.findUnique({ where: { id } });
        if (!documento) {
            throw new UnauthorizedException("Comprovante não encontrado");
        }
        if (this.casl.usuario.papel !== "ADMINISTRADOR" && documento.enviadoPorId !== this.casl.usuario.id) {
            throw new UnauthorizedException("Só é possível remover comprovantes enviados por você");
        }
        return this.prisma.documento.delete({ where: { id } });
    }
}
