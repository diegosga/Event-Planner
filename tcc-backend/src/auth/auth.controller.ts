import { Controller, Get, Post, Body, Patch, Param, Delete, Res, Req, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsuarioResponseDto, UsuarioOrganizacaoResponseDto, LoginDTO } from  './dto/create-auth.dto';
import { StatusVinculo } from '@prisma/client';
import dayjs from 'dayjs';
import type { Response,Request } from 'express';
import { JwtService } from '@nestjs/jwt';

@Controller('auth')
export class AuthController {
  usuarioService: any;
  constructor(private readonly authService: AuthService, private readonly jwtService:JwtService) {}

  
  @Post('cadastro')
      async criarConta(@Body() data: UsuarioResponseDto) {
          return this.authService.criarConta(data);
      }
  @Post('login')
  async create(@Body() login: LoginDTO, @Res({passthrough:true}) response: Response) {
    const token = await this.authService.validar(login);
    response.cookie('token',token,{
      httpOnly:true,
      secure:true,
      sameSite:'lax',
    })
    return `Login realizado`;
  }

  @Post("funcionarios")
  async cadastrarFuncionario(
    @Body() dto: UsuarioResponseDto, status:StatusVinculo, orgId:number
  ){

    if(dto.id!=undefined){
    const dtoVin = {
      usuarioId: dto.id,
      organizacaoId: orgId,
      status: status,
      cadastradoEm: dayjs().format('DD/MM/YYYY HH:mm:ss')
    }
    const usuario = await this.authService.criarConta(dto);

    const vinculo = await this.authService.criarVinculo(
      dtoVin
    )
    return{
      usuario,
      vinculo
    }
    }
    
  }
  @Get()
  findAll() {
    return this.authService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.authService.findOne(+id);
  }



  @Patch(':id')
  update() {
    return;
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.authService.remove(+id);
  }
}
