import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateTarefaDto } from './dto/tarefa.dto';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { ParticipanteEventoService } from 'src/participante-evento/participante-evento.service';
import dayjs from 'dayjs';

// Organização que administra a plataforma/eventos — só pessoas vinculadas
// a ela podem ser responsáveis por tarefas do cronograma. Responsáveis com
// cargo simbólico (FUNCIONARIO) não fazem login, então o
// administrador é quem dá segmento às tarefas deles.
const ORGANIZACAO_PROPRIETARIA_ID = 1;

@Injectable()
export class TarefaService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService, private participanteEvento: ParticipanteEventoService) {}

    async create(data: CreateTarefaDto) {
        const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');
        const perm = this.casl.ability;
        if(!perm.can("create","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }

        const cronograma = await this.prisma.cronograma.findUnique({
            where: { id: data.cronogramaId },
            select: { eventoId: true },
        });
        if (!cronograma) {
            throw new UnauthorizedException("Cronograma não encontrado");
        }

        if (!data.responsavelId) {
            return this.prisma.tarefa.create({ data });
        }

        const resp = await this.prisma.usuario.findUnique({where:{
            id:data.responsavelId}, include:{vinculos:true}});

        const vinculoProprietaria = resp?.vinculos.find(
            (v) => v.organizacaoId === ORGANIZACAO_PROPRIETARIA_ID && v.status === 'ATIVO',
        );
        if (!resp || !vinculoProprietaria) {
            throw new UnauthorizedException("O responsável deve ser um funcionário da organização proprietária");
        }

        const tarefa = await this.prisma.tarefa.create({data});

        await this.participanteEvento.create({
                eventoId: cronograma.eventoId,
                usuarioId: resp.id,
                organizacaoId: vinculoProprietaria.organizacaoId,
                ativo:true

            });
        return tarefa
    }

    async createMany(data: CreateTarefaDto[]) {
        const perm = this.casl.ability;
        if(!perm.can("create","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }

        const tarefas = await this.prisma.tarefa.createManyAndReturn({ data });

        // Mesmo vínculo do create: cada responsável vira participante do
        // evento (uma vez só, mesmo com várias tarefas).
        const responsaveis = [...new Set(data.map((t) => t.responsavelId).filter((id): id is number => Boolean(id)))];
        if (responsaveis.length > 0) {
            const cronograma = await this.prisma.cronograma.findUnique({
                where: { id: data[0].cronogramaId },
                select: { eventoId: true },
            });
            for (const usuarioId of responsaveis) {
                await this.participanteEvento.create({
                    eventoId: cronograma!.eventoId,
                    usuarioId,
                    organizacaoId: ORGANIZACAO_PROPRIETARIA_ID,
                    ativo: true,
                });
            }
        }
        return tarefas;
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

        const usuario = this.casl.usuario;
        const tarefaAtual = await this.prisma.tarefa.findUnique({ where: { id } });
        if (!tarefaAtual) {
            throw new UnauthorizedException("Tarefa não encontrada");
        }

        if (usuario.papel !== 'ADMINISTRADOR') {
            const vinculoProprietaria = await this.prisma.usuarioOrganizacao.findFirst({
                where: { usuarioId: usuario.id, organizacaoId: ORGANIZACAO_PROPRIETARIA_ID, status: 'ATIVO' },
            });
            const ehResponsavel = tarefaAtual.responsavelId === usuario.id;
            if (!vinculoProprietaria || !ehResponsavel) {
                throw new UnauthorizedException(
                    "Apenas funcionários da organização proprietária responsáveis pela tarefa podem alterá-la",
                );
            }
        }

        if (data.responsavelId) {
            const vinculoResponsavel = await this.prisma.usuarioOrganizacao.findFirst({
                where: { usuarioId: data.responsavelId, organizacaoId: ORGANIZACAO_PROPRIETARIA_ID, status: 'ATIVO' },
            });
            if (!vinculoResponsavel) {
                throw new UnauthorizedException("O responsável deve ser um funcionário da organização proprietária");
            }
        }

        const evidenciaNova = data.evidenciaUrl && data.evidenciaUrl !== tarefaAtual.evidenciaUrl;
        if (!evidenciaNova) {
            return this.prisma.tarefa.update({ where: { id }, data });
        }
        const cronograma = await this.prisma.cronograma.findUnique({
            where: { id: tarefaAtual.cronogramaId },
            select: { eventoId: true, evento: { select: { nome: true } } },
        });
        if (!cronograma) throw new UnauthorizedException("Cronograma não encontrado");
        const concluidaEm = data.concluidaEm ?? tarefaAtual.concluidaEm;
        const [tarefa] = await this.prisma.$transaction([
            this.prisma.tarefa.update({ where: { id }, data }),
            this.prisma.documento.create({
                data: {
                    eventoId: cronograma.eventoId,
                    tarefaId: id,
                    enviadoPorId: data.responsavelId ?? tarefaAtual.responsavelId ?? usuario.id,
                    nomeArquivo: `Evidência de conclusão da tarefa ${data.descricao ?? tarefaAtual.descricao} do evento ${cronograma.evento.nome} concluido em ${concluidaEm}`,
                    tipo: 'Evidencia de conclusão da tarefa',
                    url: data.evidenciaUrl!,
                    visibilidade: ['EQUIPE'],
                    criadoEm: concluidaEm ?? dayjs().format('DD/MM/YYYY HH:mm:ss'),
                },
            }),
        ]);
        return tarefa;
    }

    // Atualiza cada tarefa pelo mesmo update individual, para manter as
    // regras de quem pode alterar cada uma.
    async updateMany(data: (CreateTarefaDto & { id: number })[]) {
        const tarefas: Awaited<ReturnType<TarefaService['update']>>[] = [];
        for (const { id, ...tarefa } of data) {
            tarefas.push(await this.update(Number(id), tarefa));
        }
        return tarefas;
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.tarefa.delete({ where: { id } });
    }
}
