
import { Controller, Get, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { WhatsappService } from './whatsapp.service';

@UseGuards(AuthGuard)
@Controller('whatsapp')
export class WhatsappController {
  constructor(
    private readonly whatsappService: WhatsappService,
  ) {}

  @Get('status')
  status(@Req() req: Request) {
    this.exigirAdmin(req);
    return this.whatsappService.status();
  }

  @Post('desconectar')
  desconectar(@Req() req: Request) {
    this.exigirAdmin(req);
    return this.whatsappService.desconectar();
  }

  @Get('confirmacao')
  confirmacao(@Req() req: Request) {
    return this.whatsappService.confirmacao(req.user!);
  }

  private exigirAdmin(req: Request) {
    if (req.user?.papel !== 'ADMINISTRADOR')
      throw new UnauthorizedException('Apenas administradores podem gerenciar o WhatsApp');
  }
}
