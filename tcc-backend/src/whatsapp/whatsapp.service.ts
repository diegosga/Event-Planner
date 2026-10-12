
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  isLidUser,
  isPnUser,
  jidNormalizedUser,
  normalizeMessageContent,
  useMultiFileAuthState,
  type ConnectionState,
  type SocketConfig,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { createHmac, timingSafeEqual } from 'crypto';
import { rm } from 'fs/promises';
import { join } from 'path';
import QRCode from 'qrcode';
import { PrismaService } from 'src/prisma/prisma.service';

export type EstadoWhatsapp = 'desconectado' | 'aguardando_qr' | 'conectado';
const PASTA_SESSAO = join(process.cwd(), '.whatsapp-sessao');
const CODIGO_CONFIRMACAO = /EP-([0-9A-Z]+)-([0-9A-F]{8})/i;
const ESPERA_MAXIMA_MS = 30_000;
const loggerSilencioso: SocketConfig['logger'] = {
  level: 'silent',
  child: () => loggerSilencioso,
  trace() {},
  debug() {},
  info() {},
  warn() {},
  error() {},
};

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
export class WhatsappService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WhatsappService.name);
  private sock?: WASocket;
  private estado: EstadoWhatsapp = 'desconectado';
  private qr: string | null = null;
  private tentativas = 0;
  private reconexao?: NodeJS.Timeout;
  private encerrando = false;
  private fila: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    void this.conectar();
  }

  onModuleDestroy() {
    this.encerrando = true;
    clearTimeout(this.reconexao);
    this.sock?.end(undefined);
  }

  private async conectar() {
    try {
      const { state, saveCreds } = await useMultiFileAuthState(PASTA_SESSAO);
      const sock = makeWASocket({
        auth: state,
        logger: loggerSilencioso,
        browser: Browsers.ubuntu('Event Planner'),
        markOnlineOnConnect: false,
        syncFullHistory: false,
      });
      this.sock = sock;

      sock.ev.on('creds.update', saveCreds);
      sock.ev.on('connection.update', (atualizacao) => void this.aoMudarConexao(sock, atualizacao));
      sock.ev.on('messages.upsert', ({ messages, type }) => {
        if (type !== 'notify') return;
        for (const mensagem of messages) void this.aoReceber(sock, mensagem);
      });
    } catch (error) {
      this.logger.error('Não foi possível iniciar o WhatsApp', error);
      this.agendarReconexao();
    }
  }

  private async aoMudarConexao(sock: WASocket, { connection, lastDisconnect, qr }: Partial<ConnectionState>) {
    if (sock !== this.sock) return;

    if (qr) {
      if (this.estado !== 'aguardando_qr') {
        this.logger.log('WhatsApp aguardando a leitura do QR code na tela "WhatsApp" do administrador');
      }
      this.qr = qr;
      this.estado = 'aguardando_qr';
    }

    if (connection === 'open') {
      this.estado = 'conectado';
      this.qr = null;
      this.tentativas = 0;
      this.logger.log(`WhatsApp conectado`);
      return;
    }

    if (connection !== 'close') return;
    this.estado = 'desconectado';
    this.qr = null;
    if (this.encerrando) return;

    const codigo = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
    if (codigo === DisconnectReason.connectionReplaced) {
      // Outra instância assumiu a mesma sessão; reconectar faria as duas se derrubarem em laço.
      this.logger.warn('WhatsApp aberto em outra instância do backend; esta não vai reconectar');
      return;
    }
    if (codigo === DisconnectReason.loggedOut) {
      this.logger.warn('WhatsApp desconectado pelo aparelho; será preciso ler o QR code de novo');
      await rm(PASTA_SESSAO, { recursive: true, force: true });
    }
    // Logo após ler o QR code o WhatsApp pede uma reconexão imediata.
    this.agendarReconexao(codigo === DisconnectReason.restartRequired || codigo === DisconnectReason.loggedOut);
  }

  private agendarReconexao(imediata = false) {
    if (this.encerrando) return;
    const espera = imediata ? 0 : Math.min(ESPERA_MAXIMA_MS, 2_000 * 2 ** this.tentativas++);
    clearTimeout(this.reconexao);
    this.reconexao = setTimeout(() => void this.conectar(), espera);
  }

  private numero() {
    const id = this.sock?.user?.id;
    return id ? jidNormalizedUser(id).split('@')[0] : null;
  }

  // O código é derivado do id do usuário, então não precisa ser guardado no banco.
  private codigoDe(usuarioId: number) {
    const assinatura = createHmac('sha256', this.config.getOrThrow<string>('JWT_SECRET'))
      .update(`whatsapp:${usuarioId}`)
      .digest('hex')
      .slice(0, 8);
    return `EP-${usuarioId.toString(36)}-${assinatura}`.toUpperCase();
  }

  private lerCodigo(texto: string) {
    const achado = CODIGO_CONFIRMACAO.exec(texto);
    if (!achado) return null;
    const usuarioId = parseInt(achado[1], 36);
    if (!Number.isSafeInteger(usuarioId)) return null;
    const recebido = Buffer.from(achado[0].toUpperCase());
    const esperado = Buffer.from(this.codigoDe(usuarioId));
    return recebido.length === esperado.length && timingSafeEqual(recebido, esperado) ? usuarioId : null;
  }

  // Confirma o WhatsApp do cliente quando ele envia a mensagem pronta do QR code.
  private async aoReceber(sock: WASocket, mensagem: WAMessage) {
    try {
      const jid = mensagem.key.remoteJid;
      if (mensagem.key.fromMe || !jid || !(isPnUser(jid) || isLidUser(jid))) return;

      const conteudo = normalizeMessageContent(mensagem.message);
      const usuarioId = this.lerCodigo(conteudo?.conversation ?? conteudo?.extendedTextMessage?.text ?? '');
      if (!usuarioId) return;

      const { count } = await this.prisma.usuario.updateMany({
        where: { id: usuarioId },
        data: { whatsappJid: jid, vaiReceberNovidades: true },
      });
      if (!count) return;
      await sock.sendMessage(jid, {
        text: 'Pronto! Seu WhatsApp foi confirmado e você vai receber as novidades do Event Planner por aqui. ✅',
      });
    } catch (error) {
      this.logger.error('Erro ao confirmar WhatsApp de um cliente', error);
    }
  }

  async status() {
    return {
      estado: this.estado,
      numero: this.estado === 'conectado' ? this.numero() : null,
      qr: this.qr ? await QRCode.toDataURL(this.qr, { margin: 1, width: 320 }) : null,
    };
  }

  // Encerra a sessão no aparelho; o fechamento da conexão apaga as credenciais e gera um novo QR code.
  async desconectar() {
    if (this.estado === 'conectado') await this.sock?.logout();
    return this.status();
  }

  // Dados do QR code que o cliente lê depois do cadastro para abrir a conversa com a empresa.
  async confirmacao(usuario: { id: number; whatsappJid: string | null }) {
    const numero = this.estado === 'conectado' ? this.numero() : null;
    if (!numero) return { disponivel: false, confirmado: !!usuario.whatsappJid, link: null, qr: null };

    const texto = `Olá! Quero receber as novidades do Event Planner. Código: ${this.codigoDe(usuario.id)}`;
    const link = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
    return {
      disponivel: true,
      confirmado: !!usuario.whatsappJid,
      link,
      qr: await QRCode.toDataURL(link, { margin: 1, width: 320 }),
    };
  }

  // O WhatsApp devolve o número como está registrado, que no Brasil pode não ter o nono dígito.
  private async jidDoTelefone(sock: WASocket, telefone: string | null) {
    const digitos = (telefone ?? '').replace(/\D/g, '');
    if (digitos.length < 10) return null;
    const [achado] = (await sock.onWhatsApp(digitos.length <= 11 ? `55${digitos}` : digitos)) ?? [];
    return achado?.exists ? achado.jid : null;
  }

  // Usa o WhatsApp confirmado pelo QR code ou, na falta dele, o telefone informado no cadastro.
  // Os envios saem um por vez, com intervalo, para a conta não ser tratada como disparo em massa.
  enviarParaUsuario(usuario: { contato: string | null; whatsappJid: string | null }, mensagem: string) {
    const envio = this.fila.then(async () => {
      if (this.estado !== 'conectado' || !this.sock) throw new Error('WhatsApp não está conectado');
      const jid = usuario.whatsappJid ?? (await this.jidDoTelefone(this.sock, usuario.contato));
      if (!jid) throw new Error(`O telefone ${usuario.contato ?? '(vazio)'} não tem WhatsApp`);
      await this.sock.sendMessage(jid, { text: mensagem });
      await esperar(1_500 + Math.random() * 2_500);
    });
    this.fila = envio.catch(() => undefined);
    return envio;
  }
}
