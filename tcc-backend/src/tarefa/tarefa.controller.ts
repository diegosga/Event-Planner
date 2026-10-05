import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { TarefaService } from './tarefa.service';
import { CreateTarefaDto } from './dto/tarefa.dto';
import { AuthGuard } from 'src/auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('tarefas')
export class TarefaController {
    constructor(private readonly tarefaService: TarefaService) {}

    @Post()
    async create(@Body() data: CreateTarefaDto) {
        return this.tarefaService.create(data);
    }

    @Post('many')
    async createMany(@Body() data: CreateTarefaDto[]) {
        return this.tarefaService.createMany(data);
    }

    @Get()
    async findAll() {
        return this.tarefaService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.tarefaService.findOne(Number(id));
    }

    @Get('cronograma/:cronogramaId')
    async findByCronograma(@Param('cronogramaId') cronogramaId: number) {
        return this.tarefaService.findByCronograma(Number(cronogramaId));
    }

    @Get('responsavel/:responsavelId')
    async findByResponsavel(@Param('responsavelId') responsavelId: number) {
        return this.tarefaService.findByResponsavel(Number(responsavelId));
    }

    // Declarada antes de ':id' para "many" não ser lido como id.
    @Put('many')
    async updateMany(@Body() data: (CreateTarefaDto & { id: number })[]) {
        return this.tarefaService.updateMany(data);
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateTarefaDto) {
        return this.tarefaService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.tarefaService.delete(Number(id));
    }
}
