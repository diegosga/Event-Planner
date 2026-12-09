import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ItemEventoService } from './item-evento.service';
import { CreateItemEventoDto } from './dto/item-evento.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('itens-evento')
export class ItemEventoController {
    constructor(private readonly itemEventoService: ItemEventoService) {}

    @Post()
    async create(@Body() data: CreateItemEventoDto) {
        return this.itemEventoService.create(data);
    }

    @Get()
    async findAll() {
        return this.itemEventoService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.itemEventoService.findOne(Number(id));
    }

    @Get('evento/:eventoId')
    async findByEvento(@Param('eventoId') eventoId: number) {
        return this.itemEventoService.findByEvento(Number(eventoId));
    }

    @Put(':id/preco')
    async alterarPreco(@Param('id') id: number, @Body() data: { precoUnitario?: unknown }) {
        return this.itemEventoService.alterarPreco(Number(id), data?.precoUnitario);
    }

    @Put(':id/opcoes')
    async alterarOpcoes(@Param('id') id: number, @Body() data: { opcoes?: unknown }) {
        return this.itemEventoService.alterarOpcoes(Number(id), data?.opcoes);
    }

    @Post(':id/solicitacoes-opcao')
    async solicitarOpcao(@Param('id') id: number, @Body() data: { nome?: unknown; descricao?: unknown }) {
        return this.itemEventoService.solicitarOpcao(Number(id), data);
    }

    @Post(':id/solicitacoes-opcao/:nome/aprovar')
    async aprovarSolicitacao(@Param('id') id: number, @Param('nome') nome: string) {
        return this.itemEventoService.aprovarSolicitacao(Number(id), nome);
    }

    @Put(':id/solicitacoes-opcao/:nome/foto')
    async fotoDaSolicitacao(@Param('id') id: number, @Param('nome') nome: string, @Body() data: { fotoUrl?: unknown }) {
        return this.itemEventoService.fotoDaSolicitacao(Number(id), nome, data?.fotoUrl ?? null);
    }

    @Delete(':id/solicitacoes-opcao/:nome')
    async removerSolicitacao(@Param('id') id: number, @Param('nome') nome: string) {
        return this.itemEventoService.removerSolicitacao(Number(id), nome);
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateItemEventoDto) {
        return this.itemEventoService.update(Number(id), data);
    }

    @Delete(':id/remocao')
    async desfazerRemocao(@Param('id') id: number) {
        return this.itemEventoService.desfazerRemocao(Number(id));
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.itemEventoService.delete(Number(id));
    }
}
