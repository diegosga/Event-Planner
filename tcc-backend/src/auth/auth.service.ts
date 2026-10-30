import { BadRequestException, ConflictException, Injectable, NotFoundException, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { PapelUsuario } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {compare} from "bcrypt"
import * as bcrypt from 'bcrypt';
import { UsuarioResponseDto, UsuarioOrganizacaoResponseDto, LoginDTO } from  './dto/create-auth.dto';
import dayjs from 'dayjs';
import { JwtService } from '@nestjs/jwt';
import type { Response,Request } from 'express';
import { AuthGuard } from './auth.guard';
import { cargoOuPermissao, ehPapelSimbolico, MSG_ADMINISTRADOR_SO_NA_ORGANIZACAO_PRINCIPAL, ORGANIZACAO_ADMINISTRADORA_ID } from './papeis';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service';


@Injectable()
export class AuthService {
  constructor( private prisma: PrismaService, private JwtService: JwtService, private casl: CaslAbilityService) {}
  
      // Administrador só existe na organização principal; sem organização informada também não vale.
      exigirOrganizacaoDoAdministrador(papel: PapelUsuario, organizacaoId?: number | null) {
          if (papel === 'ADMINISTRADOR' && Number(organizacaoId) !== ORGANIZACAO_ADMINISTRADORA_ID)
              throw new BadRequestException(MSG_ADMINISTRADOR_SO_NA_ORGANIZACAO_PRINCIPAL);
      }

      async criarVinculo(data: UsuarioOrganizacaoResponseDto) {
          const vinculo = await this.prisma.usuarioOrganizacao.create({ data });
          return vinculo;
      }
  
      async criarConta(UsuarioResponseDto: UsuarioResponseDto) {
          const simbolico = ehPapelSimbolico(UsuarioResponseDto.papel);
          if (!simbolico && !UsuarioResponseDto.senhaHash) throw new BadRequestException("Senha é obrigatória");
          const senhaHash = simbolico ? null : await bcrypt.hash(UsuarioResponseDto.senhaHash!, 10);
          const criadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
          const atualizadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
          const usuario_existe= await this.findUser(UsuarioResponseDto.email);
          const doc = UsuarioResponseDto.documento;
          const usuario_doc = await this.findUserDoc(doc);
          if(usuario_existe || usuario_doc) throw new ConflictException("Um usuário com essas credenciais já existe");

          const novaConta = await this.prisma.usuario.create({ data:{
            ...UsuarioResponseDto,
            senhaHash,
            criadoEm,
            atualizadoEm

          } });
          return novaConta;
      }

      async findUserDoc(documento:string){
      return await this.prisma.usuario.findUnique({
        where:{
          documento
          
        },
      
  
      })
    }
  
      async findUser(email:string){
      return await this.prisma.usuario.findUnique({
        where:{
          email,
          
        },
      include: {
    vinculos: {
      include: {
        organizacao: true, 
      },
    },
      }})
    }
  

  findAll() {
    const perm = this.casl.ability;
    if(!perm.can("read","usuario")){
      throw new UnauthorizedException("Processo não autorizado")
            }
    return this.prisma.usuario.findMany();
  }

  async findColaboradores() {
    return await this.prisma.usuario.findMany({
      where: { papel: { not: 'CLIENTE' } },
      select: {
        id: true,
        nome: true,
        papel: true,
        cargo: true,
        documento: true,
        email: true,
        contato: true,
        criadoEm: true,
        atualizadoEm: true,
        vinculos: { include: { organizacao: true } },
      },
      orderBy: { nome: 'asc' },
    });
  }

  async atualizarColaborador(id: number, dto: UsuarioResponseDto, orgId?: number) {
    const atual = await this.prisma.usuario.findUnique({ where: { id }, include: { vinculos: true } });
    if (!atual) throw new NotFoundException("Colaborador não encontrado");

    if (dto.email && dto.email !== atual.email && await this.findUser(dto.email))
      throw new ConflictException("Já existe um usuário com esse e-mail");
    if (dto.documento && dto.documento !== atual.documento && await this.findUserDoc(dto.documento))
      throw new ConflictException("Já existe um usuário com esse documento");

    const papel = dto.papel ?? atual.papel;
    this.exigirOrganizacaoDoAdministrador(papel, orgId ?? atual.vinculos[0]?.organizacaoId);
    let senhaHash: string | null | undefined;
    if (ehPapelSimbolico(papel)) senhaHash = null;
    else if (dto.senhaHash) senhaHash = await bcrypt.hash(dto.senhaHash, 10);
    else if (!atual.senhaHash) throw new BadRequestException("Informe uma senha para dar acesso ao sistema a este cargo");

    const agora = dayjs().format('DD/MM/YYYY HH:mm:ss');

    return await this.prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.update({
        where: { id },
        data: {
          nome: dto.nome,
          documento: dto.documento,
          contato: dto.contato,
          email: dto.email,
          papel,
          ...(dto.cargo !== undefined ? { cargo: dto.cargo?.trim() || null } : {}),
          senhaHash,
          atualizadoEm: agora,
        },
        select: { id: true, nome: true, papel: true, cargo: true, documento: true, email: true, contato: true },
      });

      if (orgId && !atual.vinculos.some((v) => v.organizacaoId === orgId)) {
        const principal = atual.vinculos[0];
        if (principal)
          await tx.usuarioOrganizacao.update({ where: { id: principal.id }, data: { organizacaoId: orgId } });
        else
          await tx.usuarioOrganizacao.create({
            data: { usuarioId: id, organizacaoId: orgId, cadastradoEm: agora },
          });
      }

      return usuario;
    });
  }

  async findVinculos() {
    return await this.prisma.usuarioOrganizacao.findMany();
  }

  async findByOrganizacao(organizacaoId: number) {
    const vinculos = await this.prisma.usuarioOrganizacao.findMany({
      where: { organizacaoId },
      include: { usuario: true },
    });
    return vinculos.map((v) => v.usuario);
  }

  async validar(login:LoginDTO){
    let token;
    if(!login?.email || !login?.senha) throw new BadRequestException("Informe e-mail e senha");
    const usuario = await this.findUser(login.email);
    if(!usuario) throw new UnauthorizedException("Usuario não encontrado");
    if(ehPapelSimbolico(usuario.papel) || !usuario.senhaHash)
      throw new UnauthorizedException("Não foi possivel acessar o sistema");
    const senhaValida = await compare(login.senha, usuario.senhaHash);
    if (!senhaValida) throw new UnauthorizedException("Credencial invalida");
    if(usuario.vinculos?.[0]?.organizacaoId)
      token = this.JwtService.sign({cargo: usuario.papel, 
    sub: usuario.id, 
    orgId: usuario.vinculos[0].organizacaoId}
    ,{secret: process.env.JWT_SECRET , algorithm: "HS256"}
  );
    else token = this.JwtService.sign({cargo:usuario.papel,
      sub:usuario.id
    },{secret: process.env.JWT_SECRET , algorithm: "HS256"})
    
    return {token};
  }
  

  async findOne(id: number) {
    return await this.prisma.usuario.findUnique({
  where: { id },
  include: {
    vinculos: {
      include: {
        organizacao: true, 
      },
    },
  }
});
  }



  async remove(id: number) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
      include: { _count: { select: { eventosDoCliente: true, documentos: true, alteracoesEvento: true } } },
    });
    if (!usuario) throw new NotFoundException("Usuário não encontrado");

    const { eventosDoCliente, documentos, alteracoesEvento } = usuario._count;
    if (eventosDoCliente || documentos || alteracoesEvento)
      throw new ConflictException("Este usuário possui eventos, documentos ou histórico registrados e não pode ser excluído");

    const [, , , , , removido] = await this.prisma.$transaction([
      // Tarefas concluídas guardam o nome e cargo do responsável excluído; nas demais o vínculo é removido direto
      this.prisma.tarefa.updateMany({
        where: { status: 'CONCLUIDA', responsaveis: { some: { id } } },
        data: { responsaveisExcluidos: { push: `${usuario.nome} — ${cargoOuPermissao(usuario)}` } },
      }),
      this.prisma.pagamento.updateMany({ where: { registradoPorId: id }, data: { registradoPorId: null } }),
      this.prisma.movimentacaoEstoque.updateMany({ where: { usuarioId: id }, data: { usuarioId: null } }),
      this.prisma.participanteEvento.deleteMany({ where: { usuarioId: id, organizacaoId: null } }),
      this.prisma.participanteEvento.updateMany({ where: { usuarioId: id }, data: { usuarioId: null } }),
      this.prisma.usuario.delete({ where: { id }, select: { id: true, nome: true } }),
    ]);
    return removido;
  }
}
