import { PrismaService } from 'src/prisma/prisma.service';
import { StatusEvento, Usuario } from '@prisma/client';
import dayjs from 'dayjs';

// Cria um registro no histórico do evento com data e hora, sem mudar o status do evento.
// Cada parte vira uma linha na tela (a tela separa a observação por ";").
// Retorna a operação para entrar na mesma transação da alteração registrada.
export function registroHistorico(
    prisma: PrismaService,
    dados: { eventoId: number; statusEvento: StatusEvento; usuario: Usuario; partes: string[] },
) {
    return prisma.historicoEvento.create({
        data: {
            eventoId: dados.eventoId,
            usuarioId: dados.usuario.id,
            statusNovo: dados.statusEvento,
            observacao: dados.partes.map((parte) => parte.replace(/;/g, ',')).join('; '),
            criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
        },
    });
}
