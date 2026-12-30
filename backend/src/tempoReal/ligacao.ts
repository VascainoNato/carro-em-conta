import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { z } from 'zod';
import { LIGACAO_BYTES, LIGACAO_POR_MINUTO, LIGACOES_POR_CONTA, SINAL_SEGUNDOS } from '../config/chat.ts';
import { pode } from '../config/permissoes.ts';
import { hashToken } from '../hooks/conta.hook.ts';
import { lerToken } from '../middlewares/sessao.ts';
import { aEscrever } from '../services/chat.service.ts';
import { lerSessao } from '../services/sessao.service.ts';
import type { Db } from '../types/db.types.ts';
import type { Central } from './central.ts';

const CAMINHO = '/api/chat/ligacao';
/** O único recado que o navegador manda por aqui. Tudo o que se grava vai por pedidos normais. */
const recado = z.object({ tipo: z.literal('escrever'), conversa: z.uuid() });

const RECUSAS = { 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 429: 'Too Many Requests', 503: 'Service Unavailable' };
function recusar(s: Duplex, estado: keyof typeof RECUSAS) {
  s.end(`HTTP/1.1 ${estado} ${RECUSAS[estado]}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

interface Opcoes { db: Db; central: Central; siteUrl: string; /** Segundos. */ sinal?: number }

/** Liga o WebSocket do chat ao servidor da API. */
export function ligarChat(servidor: Server, { db, central, siteUrl, sinal = SINAL_SEGUNDOS }: Opcoes) {
  const origem = new URL(siteUrl).origin;
  const wss = new WebSocketServer({ noServer: true, maxPayload: LIGACAO_BYTES, perMessageDeflate: false });

  /** Quem pode estar ligado agora: com sessão e com o chat. Um particular não tem loja. */
  async function quemE(token: string) {
    const conta = await lerSessao(db, token);
    return conta && pode(conta.tipo, 'chat:conversar') ? { conta: conta.id, loja: conta.loja?.id ?? null } : null;
  }

  servidor.on('upgrade', (req: IncomingMessage, s: Duplex, cabeca: Buffer) => {
    s.on('error', () => s.destroy());
    void (async () => {
      if (req.url?.split('?')[0] !== CAMINHO) return recusar(s, 404);
      // O CORS não protege um WebSocket: sem isto, outro site ligava-se com a sessão de quem o visitasse.
      if (req.headers.origin !== origem) return recusar(s, 403);
      const token = lerToken(req);
      if (!token) return recusar(s, 401);
      const quem = await quemE(token);
      if (!quem) return recusar(s, 403);
      if (central.quantas(quem.conta) >= LIGACOES_POR_CONTA) return recusar(s, 429);
      wss.handleUpgrade(req, s, cabeca, ws => receber(ws, token, quem));
    })().catch(() => recusar(s, 503));
  });

  function receber(ws: WebSocket, token: string, quem: { conta: string; loja: string | null }) {
    let viva = true, recados: number[] = [];
    const sair = central.juntar({ ...quem, sessao: hashToken(token), ligacao: { enviar: t => { if (ws.readyState === ws.OPEN) ws.send(t); }, fechar: () => ws.close(4001, 'sem acesso') } });
    const fechar = () => { clearInterval(relogio); sair(); };
    const relogio = setInterval(() => void (async () => {
      if (!viva) return ws.terminate();
      viva = false; ws.ping();
      // A sessão pode ter expirado, ou a pessoa ter mudado de loja, com a ligação aberta.
      const agora = await quemE(token);
      if (!agora || agora.loja !== quem.loja) ws.close(4001, 'sem acesso');
    })().catch(() => {}), sinal * 1000).unref();
    ws.on('pong', () => { viva = true; });
    ws.on('close', fechar);
    ws.on('error', () => ws.terminate());
    ws.on('message', (dados, binario) => {
      const agora = Date.now();
      recados = [...recados.filter(d => d > agora - 60_000), agora];
      if (recados.length > LIGACAO_POR_MINUTO) return ws.close(1008, 'depressa demais');
      let lido: unknown;
      try { lido = JSON.parse(binario ? '' : String(dados)); } catch { return ws.close(1003, 'recado desconhecido'); }
      const r = recado.safeParse(lido);
      if (!r.success) return ws.close(1003, 'recado desconhecido');
      aEscrever(db, central.avisos, quem, r.data.conversa).catch(() => {});
    });
  }
  return { fechar: () => { for (const ws of wss.clients) ws.terminate(); wss.close(); } };
}
