import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards, ValidationPipe } from '@nestjs/common';
import { ItemEstoqueService } from './item-estoque.service';
import { CreateItemEstoqueDto, MovimentarItemEstoqueDto } from './dto/item-estoque.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('itens-estoque')
export class ItemEstoqueController {
    constructor(private readonly itemEstoqueService: ItemEstoqueService) {}

    @Post()
    async create(@Body() data: CreateItemEstoqueDto) {
        return this.itemEstoqueService.create(data);
    }

    @Get()
    async findAll() {
        return this.itemEstoqueService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.itemEstoqueService.findOne(Number(id));
    }

    @Get('organizacao/:organizacaoId')
    async findByOrganizacao(@Param('organizacaoId') organizacaoId: number) {
        return this.itemEstoqueService.findByOrganizacao(Number(organizacaoId));
    }

    @Get('organizacao/:organizacaoId/movimentacoes')
    async findMovimentacoes(@Param('organizacaoId') organizacaoId: number) {
        return this.itemEstoqueService.findMovimentacoesByOrganizacao(Number(organizacaoId));
    }

    @Post(':id/movimentacoes')
    async movimentar(
        @Param('id') id: number,
        @Body(new ValidationPipe({ whitelist: true, transform: true })) data: MovimentarItemEstoqueDto,
    ) {
        return this.itemEstoqueService.movimentar(Number(id), data);
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateItemEstoqueDto) {
        return this.itemEstoqueService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return await this.itemEstoqueService.delete(Number(id));
    }
}
