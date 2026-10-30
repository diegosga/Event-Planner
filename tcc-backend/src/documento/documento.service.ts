import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateDocumentoDto } from './dto/documento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';
import { registroHistorico } from 'src/common/historico';
import { TIPO_DOCUMENTO_ADITIVO, TIPO_DOCUMENTO_ADITIVO_ASSINADO } from 'src/common/aditivo';
import { enviarArquivo } from 'src/common/documentos-storage';

const statusProibidos = ['RASCUNHO',
  'AGUARDANDO_APROVACAO',
  'CONTRATADO',
  'EM_PLANEJAMENTO',
  'EM_EXECUCAO',
  'AGUARDANDO_ADITIVO',
];
const assinadoNExclui=['CONTRATADO',
  'EM_PLANEJAMENTO',
  'EM_EXECUCAO',
  'AGUARDANDO_ADITIVO',]

@Injectable()
export class DocumentoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    // Comprovantes e documentos assinados sobem pelo backend: o Storage recusa o envio direto do administrador.
    async enviarArquivo(bucket: unknown, pasta: unknown, arquivo?: { buffer: Buffer; mimetype: string }) {
        if (!['ADMINISTRADOR', 'CLIENTE'].includes(this.casl.usuario.papel)) {
            throw new UnauthorizedException('Processo não autorizado');
        }
        if (!arquivo) throw new BadRequestException('Envie um arquivo.');
        const url = await enviarArquivo(String(bucket ?? ''), String(pasta ?? ''), arquivo);
        return { url };
    }

    private async historicoArquivoTarefa(tarefaId: number | null | undefined, acao: string) {
        if (!tarefaId) return [];
        const tarefa = await this.prisma.tarefa.findUnique({
            where: { id: tarefaId },
            select: { descricao: true, cronograma: { select: { eventoId: true, evento: { select: { status: true } } } } },
        });
        if (!tarefa) return [];
        return [
            registroHistorico(this.prisma, {
                eventoId: tarefa.cronograma.eventoId,
                statusEvento: tarefa.cronograma.evento.status,
                usuario: this.casl.usuario,
                partes: [`Tarefa "${tarefa.descricao}" alterada`, acao],
            }),
        ];
    }

    async create(data: CreateDocumentoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Documento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        const [documento] = await this.prisma.$transaction([
            this.prisma.documento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } }),
            ...(await this.historicoArquivoTarefa(data.tarefaId, 'Arquivo enviado')),
        ]);
        return documento;
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","Documento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.documento.findMany();
    }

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
                evento: { select: { id: true, nome: true, status: true, dataEvento: true } },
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
        const documento = await this.prisma.documento.findUnique( {where: { id }, include: {
                evento: { select: { id: true, nome: true, status: true, dataEvento: true } }}});

        if (!documento) {
            throw new UnauthorizedException("Comprovante não encontrado");
        }
        if(documento.tipo==="Primeiro contrato do evento"&&statusProibidos.includes(documento.evento.status) ){
            throw new UnauthorizedException("Não é possível remover o primeiro contrato do evento em andamento");
        }
        if(documento.tipo==="Contrato assinado"&&assinadoNExclui.includes(documento.evento.status) ){
            throw new UnauthorizedException("Não é possível remover o contrato assinado do evento em andamento");
        }
        if([TIPO_DOCUMENTO_ADITIVO, TIPO_DOCUMENTO_ADITIVO_ASSINADO].includes(documento.tipo ?? "")&&assinadoNExclui.includes(documento.evento.status) ){
            throw new UnauthorizedException("Não é possível remover um aditivo do evento em andamento");
        }
        const [removido] = await this.prisma.$transaction([
            this.prisma.documento.delete({ where: { id } }),
            ...(await this.historicoArquivoTarefa(documento.tarefaId, 'Arquivo removido')),
        ]);
        return removido;
    }
}
