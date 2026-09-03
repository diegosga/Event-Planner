import { Controller, Get, Post, Body, Patch, Param, Delete, Res, Req, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsuarioResponseDto, UsuarioOrganizacaoResponseDto, LoginDTO } from  './dto/create-auth.dto';
import { StatusVinculo } from '@prisma/client';
import dayjs from 'dayjs';
import type { Response,Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import {jwtDecode} from "jwt-decode";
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
      secure:process.env.NODE_ENV === 'production',
      sameSite:'lax',
    })
    return {token:token.token};
  }

  @Post("cadastrar-funcionarios")
  async cadastrarFuncionario(
    @Body() dto: UsuarioResponseDto,
    @Body('status') status: StatusVinculo,
    @Body('orgId') orgId: number,
  ){

    if(dto.id!=undefined){
      throw new BadRequestException('id não deve ser enviado no cadastro');
    }

    if (!orgId || !status) {
      throw new BadRequestException('orgId e status são obrigatórios');
    }
    const data = {
      nome: dto.nome,
      senhaHash: dto.senhaHash,
      papel: dto.papel,
      documento: dto.documento,
      contato: dto.contato,
      email: dto.email,
      criadoEm: dto.criadoEm,
      atualizadoEm: dto.atualizadoEm,
    }
    const usuario = await this.authService.criarConta(data);

    const dtoVin = {
      usuarioId: usuario.novaConta.id,
      organizacaoId: orgId,
      status: status,
      cadastradoEm: dayjs().format('DD/MM/YYYY HH:mm:ss')
    }

    const vinculo = await this.authService.criarVinculo(
      dtoVin
    )
    const token = jwtDecode(usuario.token);
    const { exp, iat, ...payloadSemDatas } = token;
    const newtoken = this.jwtService.sign({ ...payloadSemDatas, orgId: orgId });
    return{
      usuario,
      vinculo,
      newtoken
    }
    
  }
  @Get()
  findAll() {
    return this.authService.findAll();
  }

  @Get('vinculos')
  findVinculos() {
    return this.authService.findVinculos();
  }
  @Get(':id')
  findOne(@Param('id') id: number) {
    return this.authService.findOne(Number(id));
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
