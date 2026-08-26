import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { UsuarioService } from './usuario.service';
import type { UsuarioResponseDto, UsuarioOrganizacaoResponseDto } from './dto/usuario.dto';

@Controller('usuarios')
export class UsuarioController {
    constructor(private readonly usuarioService: UsuarioService) {}

    @Post()
    async criarConta(@Body() data: UsuarioResponseDto) {
        return this.usuarioService.criarConta(data);
    }

    @Get()
    async findAll() {
        return this.usuarioService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: number) {
        return this.usuarioService.findOne(Number(id));
    }

    @Put(':id')
    async update(@Param('id') id: number, @Body() data: UsuarioResponseDto) {
        return this.usuarioService.update(Number(id), data);
    }

    @Delete(':id')
    async delete(@Param('id') id: number) {
        return this.usuarioService.delete(Number(id));
    }

    @Post('vinculo')
    async criarVinculo(@Body() data: UsuarioOrganizacaoResponseDto) {
        return this.usuarioService.criarVinculo(data);
    }
}
