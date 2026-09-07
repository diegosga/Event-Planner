import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { OrganizacaoService } from './organizacao.service';
import type { OrganizacaoResponseDto } from './dto/organizacao.dto';
import { PapelUsuario } from '@prisma/client';
import { AuthGuard } from '../auth/auth.guard';

@UseGuards(AuthGuard)
@Controller('organizacoes')
export class OrganizacaoController {
    constructor(private readonly organizacaoService: OrganizacaoService) {}

    @Post()
    async create(@Body() data: OrganizacaoResponseDto) {
        return this.organizacaoService.create(data);
    }
    @Get()
    async findAll() {
        return this.organizacaoService.findAll();
    }
    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.organizacaoService.findOne(Number(id));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: OrganizacaoResponseDto) {
        return this.organizacaoService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.organizacaoService.delete(Number(id));
    }
}
