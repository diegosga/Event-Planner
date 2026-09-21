import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateParticipanteEventoDto } from './dto/participante-evento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

@Injectable()
export class ParticipanteEventoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    async create(data: CreateParticipanteEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","ParticipanteEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        if (data.usuarioId) {
            // evita duplicar o participante quando o usuário já participa do evento
            // (ex.: uma segunda tarefa atribuída a ele no mesmo evento)
            return this.prisma.participanteEvento.upsert({
                where: { eventoId_usuarioId: { eventoId: data.eventoId, usuarioId: data.usuarioId } },
                update: { ativo: data.ativo ?? true, organizacaoId: data.organizacaoId },
                create: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') },
            });
        }
        return this.prisma.participanteEvento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } });
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","ParticipanteEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.participanteEvento.findMany();
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","ParticipanteEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.participanteEvento.findUnique({ where: { id } });
    }



    async update(id: number, data: CreateParticipanteEventoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","ParticipanteEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.participanteEvento.update({ where: { id }, data });
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","ParticipanteEvento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.participanteEvento.delete({ where: { id } });
    }
}
