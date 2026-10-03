import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreatePagamentoDto } from './dto/pagamento.dto';
import dayjs from 'dayjs';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';

@Injectable()
export class PagamentoService {
    constructor(private prisma: PrismaService, private casl: CaslAbilityService) {}

    async create(data: CreatePagamentoDto) {
        const perm = this.casl.ability;
        if(!perm.can("create","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.create({ data: { ...data, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') } });
    }

    async createMany(data: CreatePagamentoDto[]) {
        const perm = this.casl.ability;
        if(!perm.can("create","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.createMany({ data: data.map((item) => ({ ...item, criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss') })) });
    }

    async findAll() {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.findMany();
    }

    async findOne(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.findUnique({ where: { id } });
    }

    async findByEvento(eventoId: number) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.findMany({ where: { eventoId } });
    }

    async findByStatus(eventoId: number, status: string) {
        const perm = this.casl.ability;
        if(!perm.can("read","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.findMany({ where: { eventoId, status: status as any } });
    }

    async update(id: number, data: CreatePagamentoDto) {
        const perm = this.casl.ability;
        if(!perm.can("update","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        if (!data.comprovanteUrl) {
            return this.prisma.pagamento.update({ where: { id }, data });
        }
        const atual = await this.prisma.pagamento.findUnique({ where: { id }, include: { evento: true } });
        if (!atual) throw new NotFoundException('Pagamento não encontrado.');
        const comprovanteNovo = data.comprovanteUrl !== atual.comprovanteUrl;
        const numeroParcela = data.numeroParcela ?? atual.numeroParcela;
        const totalParcelas = data.totalParcelas ?? atual.totalParcelas;
        const [pagamento] = await this.prisma.$transaction([
            this.prisma.pagamento.update({ where: { id }, data }),
            ...(comprovanteNovo
                ? [
                      this.prisma.documento.create({
                          data: {
                              eventoId: atual.eventoId,
                              enviadoPorId: data.registradoPorId ?? atual.registradoPorId ?? this.casl.usuario.id,
                              nomeArquivo: `pagamento da parcela ${numeroParcela}/${totalParcelas} do evento ${atual.evento.nome}`,
                              tipo: 'Comprovante de pagamento',
                              url: data.comprovanteUrl,
                              visibilidade: ['CLIENTE', 'EQUIPE'],
                              criadoEm: atual.criadoEm,
                          },
                      }),
                  ]
                : []),
        ]);
        return pagamento;
    }

    async delete(id: number) {
        const perm = this.casl.ability;
        if(!perm.can("delete","Pagamento")){
            throw new UnauthorizedException("Processo não autorizado")
        }
        return this.prisma.pagamento.delete({ where: { id } });
    }
}
