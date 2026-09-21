import { Injectable, UnauthorizedException } from '@nestjs/common';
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
