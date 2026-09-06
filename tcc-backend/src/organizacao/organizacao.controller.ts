import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { OrganizacaoService } from './organizacao.service';
import type { OrganizacaoResponseDto } from './dto/organizacao.dto';
import { RequiredRoles } from 'src/auth/roles/required-roles.decorator';
import { PapelUsuario } from '@prisma/client';
import { AuthGuard } from 'src/auth/auth.guard';
import { RolesGuard } from 'src/auth/roles/roles.guard';

@UseGuards(AuthGuard,RolesGuard)
@Controller('organizacoes')
export class OrganizacaoController {
    constructor(private readonly organizacaoService: OrganizacaoService) {}

    @RequiredRoles(PapelUsuario.ADMINISTRADOR)
    @Post()
    async create(@Body() data: OrganizacaoResponseDto) {
        return this.organizacaoService.create(data);
    }
    @RequiredRoles(PapelUsuario.ADMINISTRADOR)
    @Get()
    async findAll() {
        return this.organizacaoService.findAll();
    }
    @RequiredRoles(PapelUsuario.ADMINISTRADOR)
    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.organizacaoService.findOne(Number(id));
    }

    @RequiredRoles(PapelUsuario.ADMINISTRADOR)
    @Put(':id')
    async update(@Param('id') id: number, @Body() data: OrganizacaoResponseDto) {
        return this.organizacaoService.update(Number(id), data);
    }

    @RequiredRoles(PapelUsuario.ADMINISTRADOR)
    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.organizacaoService.delete(Number(id));
    }
}
