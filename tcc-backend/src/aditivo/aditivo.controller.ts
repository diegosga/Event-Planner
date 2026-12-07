import { Body, Controller, Delete, Param, Post, Put, UseGuards, ValidationPipe } from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { AditivoService } from './aditivo.service';
import { AssinaturaAditivoDto, DocumentoAditivoDto } from './dto/aditivo.dto';

@UseGuards(AuthGuard)
@Controller('aditivos')
export class AditivoController {
    constructor(private readonly aditivoService: AditivoService) {}

    @Put(':id/documento')
    async salvarDocumento(
        @Param('id') id: number,
        @Body(new ValidationPipe({ whitelist: true })) data: DocumentoAditivoDto,
    ) {
        return this.aditivoService.salvarDocumento(Number(id), data.html, data.parcelas);
    }

    @Put(':id/assinatura')
    async enviarAssinatura(
        @Param('id') id: number,
        @Body(new ValidationPipe({ whitelist: true })) data: AssinaturaAditivoDto,
    ) {
        return this.aditivoService.enviarAssinatura(Number(id), data.assinadoUrl);
    }

    // O cliente cancela o envio; a organização invalida a assinatura.
    // Cancela o aditivo pendente, desfazendo o que ele já aplicou (ajustes de valor e prorrogações).
    @Delete(':id')
    async cancelar(@Param('id') id: number) {
        return this.aditivoService.cancelar(Number(id));
    }

    @Delete(':id/assinatura')
    async removerAssinatura(@Param('id') id: number) {
        return this.aditivoService.removerAssinatura(Number(id));
    }

    // Exclui as parcelas em aberto e cria a devolução quando o cliente já pagou todo o valor do evento
  // (corpo opcional: { parcelas, metodo } para dividir a devolução e já definir a forma de pagamento).
    @Post('evento/:eventoId/acertar-pagamentos')
    async acertarPagamentos(@Param('eventoId') eventoId: number, @Body() dados?: { parcelas?: unknown; metodo?: unknown }) {
        return this.aditivoService.acertarPagamentos(Number(eventoId), dados);
    }

    @Post(':id/confirmar')
    async confirmar(@Param('id') id: number) {
        return this.aditivoService.confirmar(Number(id));
    }
}
