import { Injectable, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {compare} from "bcrypt"
import * as bcrypt from 'bcrypt';
import { UsuarioResponseDto, UsuarioOrganizacaoResponseDto, LoginDTO } from  './dto/create-auth.dto';
import dayjs from 'dayjs';
import { JwtService } from '@nestjs/jwt';
import type { Response,Request } from 'express';
import { AuthGuard } from './auth.guard';
import { ehPapelSimbolico } from './papeis';


@Injectable()
export class AuthService {
  constructor( private prisma: PrismaService, private JwtService: JwtService) {}
  
      async criarVinculo(data: UsuarioOrganizacaoResponseDto) {
          const vinculo = await this.prisma.usuarioOrganizacao.create({ data });
          return vinculo;
      }
  
      async criarConta(UsuarioResponseDto: UsuarioResponseDto) {
        try {
          
        
          // Cargos simbólicos não fazem login, então não guardam senha.
          const simbolico = ehPapelSimbolico(UsuarioResponseDto.papel);
          if (!simbolico && !UsuarioResponseDto.senhaHash) throw new Error("Senha é obrigatória");
          const senhaHash = simbolico ? null : await bcrypt.hash(UsuarioResponseDto.senhaHash!, 10);
          const criadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
          const atualizadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
          const usuario_existe= await this.findUser(UsuarioResponseDto.email);
          const doc = UsuarioResponseDto.documento;
          const usuario_doc = await this.findUserDoc(doc);
          //debug ok?
          if(usuario_existe || usuario_doc) throw new Error("Um usuário com essas credenciais já existe");

          const novaConta = await this.prisma.usuario.create({ data:{
            ...UsuarioResponseDto,
            senhaHash,
            criadoEm,
            atualizadoEm

          } });
          return novaConta;
          
          } 
          catch (error) {
          console.error(`Erro ao cadastrar: ${error}`)
        }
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
    return this.prisma.usuario.findMany();
  }

  async findVinculos() {
    return await this.prisma.usuarioOrganizacao.findMany();
  }

  async findByOrganizacao(organizacaoId: number) {
    const vinculos = await this.prisma.usuarioOrganizacao.findMany({
      where: { organizacaoId, status: 'ATIVO' },
      include: { usuario: true },
    });
    return vinculos.map((v) => v.usuario);
  }

  async validar(login:LoginDTO){
    let token;
    const usuario = await this.findUser(login.email);
    if(!usuario) throw new UnauthorizedException("Usuario não encontrado");
    if(ehPapelSimbolico(usuario.papel) || !usuario.senhaHash)
      throw new UnauthorizedException("Este cargo não tem acesso ao sistema");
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



  remove(id: number) {
    return this.prisma.usuario.delete({
      where:{id}
    })
  }
}
