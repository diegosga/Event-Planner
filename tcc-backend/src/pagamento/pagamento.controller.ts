import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards, ValidationPipe } from '@nestjs/common';
import { PagamentoService } from './pagamento.service';
import {
    CartaoParcelaDto,
    ComprovantePagamentoDto,
    CreatePagamentoDto,
    DadosCartaoDto,
    EditarParcelaDto,
    MudarMetodoDto,
    PagarParcelaDto,
    PedidoProrrogacaoDto,
    RecusaDto,
} from './dto/pagamento.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('pagamentos')
export class PagamentoController {
    constructor(private readonly pagamentoService: PagamentoService) {}

    @Post()
    async create(@Body() data: CreatePagamentoDto) {
        return this.pagamentoService.create(data);
    }

    @Post('many')
    async createMany(@Body() data: CreatePagamentoDto[]) {
        return this.pagamentoService.createMany(data);
    }

    @Get()
    async findAll() {
        return this.pagamentoService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.pagamentoService.findOne(Number(id));
    }

    @Get('evento/:eventoId')
    async findByEvento(@Param('eventoId') eventoId: number) {
        return this.pagamentoService.findByEvento(Number(eventoId));
    }

    @Put('evento/:eventoId/cartao')
    async salvarCartao(
        @Param('eventoId') eventoId: number,
        @Body(new ValidationPipe({ whitelist: true })) data: DadosCartaoDto,
    ) {
        return this.pagamentoService.salvarCartao(Number(eventoId), data);
    }

    @Delete('evento/:eventoId/cartao')
    async removerCartao(@Param('eventoId') eventoId: number) {
        return this.pagamentoService.removerCartao(Number(eventoId));
    }

    // Cartão do administrador, salvo na conta dele, para pagar as devoluções aos clientes.
    @Get('administrador/cartao')
    async meuCartao() {
        return this.pagamentoService.meuCartao();
    }

    @Put('administrador/cartao')
    async salvarMeuCartao(@Body(new ValidationPipe({ whitelist: true })) data: DadosCartaoDto) {
        return this.pagamentoService.salvarMeuCartao(data);
    }

    @Delete('administrador/cartao')
    async removerMeuCartao() {
        return this.pagamentoService.removerMeuCartao();
    }

    @Put(':id/cartao')
    async cartaoNovoNaParcela(
        @Param('id') id: number,
        @Body(new ValidationPipe({ whitelist: true })) data: CartaoParcelaDto,
    ) {
        const { pagarAgora, ...cartao } = data;
        return this.pagamentoService.cartaoNaParcela(Number(id), cartao, pagarAgora);
    }

    @Put(':id/cartao-salvo')
    async cartaoSalvoNaParcela(
        @Param('id') id: number,
        @Body(new ValidationPipe({ whitelist: true })) data: PagarParcelaDto,
    ) {
        return this.pagamentoService.cartaoNaParcela(Number(id), undefined, data?.pagarAgora);
    }

    @Put(':id/metodo')
    async mudarMetodoParcela(
        @Param('id') id: number,
        @Body(new ValidationPipe({ whitelist: true })) data: MudarMetodoDto,
    ) {
        return this.pagamentoService.mudarMetodoParcela(Number(id), data.metodo);
    }

    // O cliente envia o comprovante de Pix ou boleto e o administrador aprova ou recusa; só a aprovação marca como pago.
    @Put(':id/comprovante')
    async enviarComprovante(
        @Param('id') id: number,
        @Body(new ValidationPipe({ whitelist: true })) data: ComprovantePagamentoDto,
    ) {
        return this.pagamentoService.enviarComprovante(Number(id), data.comprovanteUrl);
    }

    @Delete(':id/comprovante')
    async cancelarComprovante(@Param('id') id: number) {
        return this.pagamentoService.cancelarComprovante(Number(id));
    }

    @Post(':id/comprovante/aprovar')
    async aprovarComprovante(@Param('id') id: number) {
        return this.pagamentoService.aprovarComprovante(Number(id));
    }

    @Post(':id/comprovante/recusar')
    async recusarComprovante(@Param('id') id: number, @Body(new ValidationPipe({ whitelist: true })) data: RecusaDto) {
        return this.pagamentoService.recusarComprovante(Number(id), data.motivo);
    }

    // Edição da parcela pelo administrador: depois da contratação, mudar o valor gera um aditivo ao contrato.
    @Put(':id/editar')
    async editarParcela(@Param('id') id: number, @Body(new ValidationPipe({ whitelist: true, transform: true })) data: EditarParcelaDto) {
        return this.pagamentoService.editarParcela(Number(id), data);
    }

    // Pedido de prorrogação do cliente: entra no aditivo, e a organização decide pela edição da parcela.
    @Post(':id/prorrogacao')
    async solicitarProrrogacao(
        @Param('id') id: number,
        @Body(new ValidationPipe({ whitelist: true })) data: PedidoProrrogacaoDto,
    ) {
        return this.pagamentoService.solicitarProrrogacao(Number(id), data);
    }

    @Delete(':id/prorrogacao')
    async cancelarProrrogacao(@Param('id') id: number) {
        return this.pagamentoService.cancelarProrrogacao(Number(id));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreatePagamentoDto) {
        return this.pagamentoService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.pagamentoService.delete(Number(id));
    }
}
