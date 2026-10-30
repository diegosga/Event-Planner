import { Injectable, UnauthorizedException } from '@nestjs/common';
import { StatusEvento, StatusTarefa, Tarefa } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { registroHistorico } from 'src/common/historico';
import { CreateTarefaDto } from './dto/tarefa.dto';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { ParticipanteEventoService } from 'src/participante-evento/participante-evento.service';
import dayjs from 'dayjs';

const NOMES_STATUS_TAREFA: Record<StatusTarefa, string> = {
    PENDENTE: 'Pendente',
    EM_ANDAMENTO: 'Em andamento',
    CONCLUIDA: 'Concluída',
    CANCELADA: 'Cancelada',
};

const CAMPOS_HISTORICO_TAREFA: Record<string, string> = {
    descricao: 'Descrição',
    responsavelIds: 'Responsáveis',
    dataInicio: 'Data de início',
    prazoFinal: 'Prazo final',
    status: 'Status',
    prioridade: 'Prioridade',
    observacao: 'Observação',
};

type CamposTarefa = Record<string, any>;

function formatarData(valor: string) {
    return /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor.split('-').reverse().join('/') : valor;
}

function idsUnicos(ids: unknown[] = []) {
    return [...new Set(ids.filter(Boolean).map(Number))];
}

const preenchido = (valor: unknown) => (Array.isArray(valor) ? valor.length > 0 : Boolean(valor));

function valorLegivel(campo: string, valor: unknown, nomes: Map<number, string>) {
    if (valor === null || valor === undefined || valor === '') return '—';
    if (campo === 'status') return NOMES_STATUS_TAREFA[valor as StatusTarefa] ?? String(valor);
    if (campo === 'responsavelIds') {
        const lista = (valor as number[]).map((id) => nomes.get(Number(id)) ?? `#${id}`).sort();
        return lista.length > 0 ? lista.join(', ') : '—';
    }
    if (campo === 'dataInicio' || campo === 'prazoFinal') return formatarData(String(valor));
    return String(valor);
}

// Cada mudança vira uma linha: valores antigos → novos, observação com o autor e arquivos sinalizados
function descreverAlteracoesTarefa(atual: CamposTarefa, dado: CamposTarefa, nomes: Map<number, string>, autor: string) {
    const legivel = (campo: string, origem: CamposTarefa) => valorLegivel(campo, origem[campo], nomes);
    const mudou = (campo: string) => dado[campo] !== undefined && legivel(campo, atual) !== legivel(campo, dado);
    const seta = (campo: string) =>
        `${CAMPOS_HISTORICO_TAREFA[campo]}: ${legivel(campo, atual)} → ${legivel(campo, dado)}`;

    const alteracoes: string[] = [];
    if (mudou('descricao')) alteracoes.push(`Descrição: "${legivel('descricao', atual)}" → "${legivel('descricao', dado)}"`);
    for (const campo of ['status', 'responsavelIds', 'prioridade', 'dataInicio', 'prazoFinal']) {
        if (mudou(campo)) alteracoes.push(seta(campo));
    }
    if (mudou('observacao')) {
        const nova = String(dado.observacao ?? '').trim();
        if (!nova) alteracoes.push(`Observação removida por ${autor}`);
        else alteracoes.push(`Observação ${atual.observacao ? 'alterada' : 'adicionada'} por ${autor}: "${nova}"`);
    }
    if (dado.evidenciaUrl !== undefined && (dado.evidenciaUrl || null) !== (atual.evidenciaUrl || null)) {
        alteracoes.push(dado.evidenciaUrl ? 'Arquivo enviado' : 'Arquivo removido');
    }
    return alteracoes;
}

function resumoNovaTarefa(tarefa: CamposTarefa, nomes: Map<number, string>) {
    return (['responsavelIds', 'dataInicio', 'prazoFinal'] as const)
        .filter((campo) => preenchido(tarefa[campo]))
        .map((campo) => `${CAMPOS_HISTORICO_TAREFA[campo]}: ${valorLegivel(campo, tarefa[campo], nomes)}`);
}

@Injectable()
export class TarefaService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService, private participanteEvento: ParticipanteEventoService) {}

    private async eventoDoCronograma(cronogramaId: number) {
        const cronograma = await this.prisma.cronograma.findUnique({
            where: { id: cronogramaId },
            select: { eventoId: true, evento: { select: { nome: true, status: true } } },
        });
        if (!cronograma) throw new UnauthorizedException("Cronograma não encontrado");
        return cronograma;
    }

    private async nomesDosUsuarios(ids: unknown[]) {
        const unicos = idsUnicos(ids);
        if (unicos.length === 0) return new Map<number, string>();
        const usuarios = await this.prisma.usuario.findMany({ where: { id: { in: unicos } }, select: { id: true, nome: true } });
        return new Map(usuarios.map((u) => [u.id, u.nome]));
    }

    // Todos os responsáveis precisam ser funcionários (qualquer usuário que não seja cliente)
    private async validarResponsaveis(ids: number[]) {
        if (ids.length === 0) return;
        const funcionarios = await this.prisma.usuario.count({
            where: { id: { in: ids }, papel: { not: 'CLIENTE' } },
        });
        if (funcionarios !== ids.length) {
            throw new UnauthorizedException("Os responsáveis devem ser funcionários");
        }
    }

    private async adicionarParticipantes(eventoId: number, ids: number[]) {
        for (const usuarioId of ids) {
            const vinculo = await this.prisma.usuarioOrganizacao.findFirst({ where: { usuarioId } });
            await this.participanteEvento.create({
                eventoId,
                usuarioId,
                organizacaoId: vinculo?.organizacaoId,
            });
        }
    }

    // Registra no histórico do evento uma mudança nas tarefas do cronograma, com data e hora
    private historicoTarefa(cronograma: { eventoId: number; evento: { status: StatusEvento } }, partes: string[]) {
        return registroHistorico(this.prisma, {
            eventoId: cronograma.eventoId,
            statusEvento: cronograma.evento.status,
            usuario: this.casl.usuario,
            partes,
        });
    }

    async create(data: CreateTarefaDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }

        const { responsavelIds, ...dados } = data;
        const ids = idsUnicos(responsavelIds);
        const cronograma = await this.eventoDoCronograma(data.cronogramaId);
        await this.validarResponsaveis(ids);
        const nomes = await this.nomesDosUsuarios(ids);

        const [tarefa] = await this.prisma.$transaction([
            this.prisma.tarefa.create({ data: { ...dados, responsaveis: { connect: ids.map((id) => ({ id })) } } }),
            this.historicoTarefa(cronograma, [`Tarefa "${data.descricao}" criada`, ...resumoNovaTarefa(data, nomes)]),
        ]);

        await this.adicionarParticipantes(cronograma.eventoId, ids);
        return tarefa
    }

    async createMany(data: CreateTarefaDto[]) {
        const perm = this.casl.ability;
        if(!perm.can("create","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }

        if (data.length === 0) return [];
        const cronogramaDoHistorico = await this.eventoDoCronograma(data[0].cronogramaId);
        const responsaveis = idsUnicos(data.flatMap((t) => t.responsavelIds ?? []));
        await this.validarResponsaveis(responsaveis);
        const nomes = await this.nomesDosUsuarios(responsaveis);

        const criacoes = data.map(({ responsavelIds, ...dados }) =>
            this.prisma.tarefa.create({
                data: { ...dados, responsaveis: { connect: idsUnicos(responsavelIds).map((id) => ({ id })) } },
            }),
        );
        const resultados = await this.prisma.$transaction([
            ...criacoes,
            ...data.map((t) =>
                this.historicoTarefa(cronogramaDoHistorico, [`Tarefa "${t.descricao}" criada`, ...resumoNovaTarefa(t, nomes)]),
            ),
        ]);

        await this.adicionarParticipantes(cronogramaDoHistorico.eventoId, responsaveis);
        return resultados.slice(0, criacoes.length) as Tarefa[];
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
        return this.prisma.tarefa.findMany({ where: { responsaveis: { some: { id: responsavelId } } } });
    }

    async update(id: number, data: CreateTarefaDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Tarefa")){
            throw new UnauthorizedException("Processo não autorizado")
        }

        const usuario = this.casl.usuario;
        const tarefaAtual = await this.prisma.tarefa.findUnique({
            where: { id },
            include: { responsaveis: { select: { id: true } } },
        });
        if (!tarefaAtual) {
            throw new UnauthorizedException("Tarefa não encontrada");
        }

        if (usuario.papel !== 'ADMINISTRADOR') {
            const ehResponsavel = tarefaAtual.responsaveis.some((r) => r.id === usuario.id);
            if (!ehResponsavel) {
                throw new UnauthorizedException("Apenas os responsáveis pela tarefa podem alterá-la");
            }
            if (data.status !== undefined && data.status !== tarefaAtual.status) {
                throw new UnauthorizedException("Apenas o administrador pode mudar o status da tarefa");
            }
        }

        const { responsavelIds, ...dados } = data;
        const idsAtuais = tarefaAtual.responsaveis.map((r) => r.id);
        const novosIds = responsavelIds === undefined ? undefined : idsUnicos(responsavelIds);
        if (novosIds) await this.validarResponsaveis(novosIds);
        const dadosAtualizacao = { ...dados, responsaveis: novosIds && { set: novosIds.map((id) => ({ id })) } };

        const cronograma = await this.eventoDoCronograma(tarefaAtual.cronogramaId);
        const nomes = await this.nomesDosUsuarios([...idsAtuais, ...(novosIds ?? [])]);
        const alteracoes = descreverAlteracoesTarefa(
            { ...tarefaAtual, responsavelIds: idsAtuais },
            { ...data, responsavelIds: novosIds },
            nomes,
            usuario.nome,
        );
        const adicionados = (novosIds ?? []).filter((id) => !idsAtuais.includes(id));
        const responsaveisFinais = novosIds ?? idsAtuais;
        const registroAlteracao =
            alteracoes.length > 0
                ? [this.historicoTarefa(cronograma, [`Tarefa "${tarefaAtual.descricao}" alterada`, ...alteracoes])]
                : [];

        const evidenciaNova = data.evidenciaUrl && data.evidenciaUrl !== tarefaAtual.evidenciaUrl;
        if (!evidenciaNova) {
            const [tarefa] = await this.prisma.$transaction([
                this.prisma.tarefa.update({ where: { id }, data: dadosAtualizacao }),
                ...registroAlteracao,
            ]);
            await this.adicionarParticipantes(cronograma.eventoId, adicionados);
            return tarefa;
        }
        const concluidaEm = data.concluidaEm ?? tarefaAtual.concluidaEm;
        const [tarefa] = await this.prisma.$transaction([
            this.prisma.tarefa.update({ where: { id }, data: dadosAtualizacao }),
            ...registroAlteracao,
            this.prisma.documento.create({
                data: {
                    eventoId: cronograma.eventoId,
                    tarefaId: id,
                    enviadoPorId: responsaveisFinais.includes(usuario.id) ? usuario.id : responsaveisFinais[0] ?? usuario.id,
                    nomeArquivo: `Evidência de conclusão da tarefa ${data.descricao ?? tarefaAtual.descricao} do evento ${cronograma.evento.nome} concluido em ${concluidaEm}`,
                    tipo: 'Evidencia de conclusão da tarefa',
                    url: data.evidenciaUrl!,
                    visibilidade: ['EQUIPE'],
                    criadoEm: concluidaEm ?? dayjs().format('DD/MM/YYYY HH:mm:ss'),
                },
            }),
        ]);
        await this.adicionarParticipantes(cronograma.eventoId, adicionados);
        return tarefa;
    }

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
        const tarefa = await this.prisma.tarefa.findUnique({ where: { id } });
        if (!tarefa) throw new UnauthorizedException("Tarefa não encontrada");
        const cronograma = await this.eventoDoCronograma(tarefa.cronogramaId);
        const [removida] = await this.prisma.$transaction([
            this.prisma.tarefa.delete({ where: { id } }),
            this.historicoTarefa(cronograma, [`Tarefa "${tarefa.descricao}" removida do cronograma`]),
        ]);
        return removida;
    }
}
