import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateTarefaDto } from './dto/tarefa.dto';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { ParticipanteEventoService } from 'src/participante-evento/participante-evento.service';
import dayjs from 'dayjs';

@Injectable()
export class TarefaService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService, private participanteEvento: ParticipanteEventoService) {}
    
    async create(data: CreateTarefaDto) {
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const perm = this.casl.ability;
        if(!perm.can("create","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const resp = await this.prisma.usuario.findUnique({where:{
            id:data.responsavelId}, include:{vinculos:true}});

        if (!resp || resp.vinculos.length === 0) {
            throw new UnauthorizedException("Responsável não encontrado ou sem vínculo");
        }

        const cronograma = await this.prisma.cronograma.findUnique({
            where: { id: data.cronogramaId },
            select: { eventoId: true },
        });
        if (!cronograma) {
            throw new UnauthorizedException("Cronograma não encontrado");
        }

        const tarefa = await this.prisma.tarefa.create({data});

        await this.participanteEvento.create({
                eventoId: cronograma.eventoId,
                usuarioId: resp.id,
                organizacaoId: resp.vinculos[0].organizacaoId,
                ativo:true

            });
        return tarefa
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.findMany();
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.findUnique({ where: { id } });
    }

    async findByCronograma(cronogramaId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.findMany({ where: { cronogramaId } });
    }

    async findByResponsavel(responsavelId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.findMany({ where: { responsavelId } });
    }

    async update(id: number, data: CreateTarefaDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.update({ where: { id }, data });
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.delete({ where: { id } });
    }
}
