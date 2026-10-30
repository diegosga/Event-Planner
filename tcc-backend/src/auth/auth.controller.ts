import { Controller, Get, Post, Body, Patch, Param, Delete, Res, Req, UnauthorizedException, BadRequestException, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsuarioResponseDto, UsuarioOrganizacaoResponseDto, LoginDTO } from  './dto/create-auth.dto';
import dayjs from 'dayjs';
import type { Response,Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import {jwtDecode} from "jwt-decode";
import { AuthGuard } from './auth.guard';
UseGuards(AuthGuard)
@Controller('auth')
export class AuthController {
  usuarioService: any;
  constructor(private readonly authService: AuthService, private readonly jwtService:JwtService) {}

  
  @Post('cadastro')
      async criarConta(@Body() data: UsuarioResponseDto) {
          // Este cadastro não tem organização, então não cria administrador (isso é pelo cadastro de colaboradores).
          this.authService.exigirOrganizacaoDoAdministrador(data.papel);
          return this.authService.criarConta(data);
      }
  @Post('login')
  async create(@Body() login: LoginDTO, @Res({passthrough:true}) response: Response) {
    const token = await this.authService.validar(login);
    return {token:token.token};
  }
  @UseGuards(AuthGuard)
  @Post("cadastrar-funcionarios")
  async cadastrarFuncionario(
    @Body() dto: UsuarioResponseDto,
    @Body('orgId') orgId: number,
    @Req() req: Request,
  ){
  this.exigirAdmin(req);
  if (dto.id != undefined) {
    throw new BadRequestException('id não deve ser enviado no cadastro');
  }

  if (!orgId) {
    throw new BadRequestException('orgId é obrigatório');
  }
  this.authService.exigirOrganizacaoDoAdministrador(dto.papel, orgId);

  const dadosConta = {
    nome: dto.nome,
    senhaHash: dto.senhaHash,
    papel: dto.papel,
    cargo: dto.cargo?.trim() || null,
    documento: dto.documento,
    contato: dto.contato,
    email: dto.email,
    criadoEm: dto.criadoEm,
    atualizadoEm: dto.atualizadoEm,
  };
  console.log(orgId);

  const usuario = await this.authService.criarConta(dadosConta);
  const usuarioIdGerado = usuario?.id;

  if (!usuarioIdGerado) {
    throw new BadRequestException("Não foi possível gerar a conta do usuário");
  }

  const dtoVin = {
    usuarioId: usuarioIdGerado,
    organizacaoId: orgId,
    cadastradoEm: dayjs().format('DD/MM/YYYY HH:mm:ss')
  };

  const vinculo = await this.authService.criarVinculo(dtoVin);


  return {
    usuario,
    vinculo
  };
}
  @UseGuards(AuthGuard)
  @Get()
  findAll(@Req() req: Request) {
    this.exigirAdmin(req);
    return this.authService.findAll();
  }

  @UseGuards(AuthGuard)
  @Get('vinculos')
  findVinculos(@Req() req: Request) {
    this.exigirAdmin(req);
    return this.authService.findVinculos();
  }

  @UseGuards(AuthGuard)
  @Get('colaboradores')
  findColaboradores(@Req() req: Request) {
    this.exigirAdmin(req);
    return this.authService.findColaboradores();
  }

  @UseGuards(AuthGuard)
  @Get('organizacao/:organizacaoId')
  findByOrganizacao(@Param('organizacaoId') organizacaoId: number, @Req() req: Request) {
    this.exigirAdmin(req);
    return this.authService.findByOrganizacao(Number(organizacaoId));
  }

  @UseGuards(AuthGuard)
  @Get(':id')
  findOne(@Param('id') id: number, @Req() req: Request) {
    this.exigirAdmin(req);
    return this.authService.findOne(Number(id));
  }



  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UsuarioResponseDto,
    @Body('orgId') orgId: number,
    @Req() req: Request,
  ) {
    this.exigirAdmin(req);
    return this.authService.atualizarColaborador(+id, dto, orgId ? Number(orgId) : undefined);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: Request) {
    this.exigirAdmin(req);
    if (req.user?.id === +id) throw new BadRequestException('Você não pode excluir a própria conta');
    return this.authService.remove(+id);
  }

  private exigirAdmin(req: Request) {
    if (req.user?.papel !== 'ADMINISTRADOR')
      throw new UnauthorizedException('Apenas administradores podem gerenciar colaboradores');
  }
}
