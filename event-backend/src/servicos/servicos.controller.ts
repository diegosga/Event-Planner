import { Body, Controller, Delete, Get, Post, Put, Param, UseGuards } from '@nestjs/common';
import { CreateServicoDto } from './dto/servicos.dto';
import { ServService } from './servicos.service';
import { AuthGuard } from '../auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('servicos')
export class ServController {
    constructor(private readonly servService: ServService) {}

    @Post()
    async create(@Body() data: CreateServicoDto) {
        return this.servService.create(data);
    }

    @Post('many')
    async createMany(@Body() data: CreateServicoDto[]) {
        return this.servService.createMany(data);
    }
    @Get('organizacao/:organizacaoId')
    async findByOrganizacao(@Param('organizacaoId') organizacaoId: number) {
        return this.servService.findByOrganizacao(Number(organizacaoId));
    }

    @Get()
    async findAll() {
        return this.servService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.servService.findOne(Number(id));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: CreateServicoDto) {
        return this.servService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.servService.delete(Number(id));
    }

    @Delete()
    async deleteAll() {
        return this.servService.deleteAll();
    }
}
