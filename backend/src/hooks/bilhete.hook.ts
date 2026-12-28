import { createHmac, timingSafeEqual } from 'node:crypto';

/** Deixa o site ler uma só consulta em nome de quem a fez, para desenhar o PDF. A sessão da pessoa nunca sai de onde está. */
export interface Bilhete { consulta: string; conta: string }
const MINUTOS = 5;
const assinar = (segredo: string, corpo: string) => createHmac('sha256', segredo).update(`bilhete-pdf:${corpo}`).digest();

export function criarBilhete(segredo: string, { consulta, conta }: Bilhete, agora = Date.now()): string {
  const corpo = Buffer.from(JSON.stringify([consulta, conta, agora + MINUTOS * 60_000])).toString('base64url');
  return `${corpo}.${assinar(segredo, corpo).toString('base64url')}`;
}
/** Null se foi mudado, se é de outro segredo ou se já passou do prazo. */
export function lerBilhete(segredo: string, texto: string, agora = Date.now()): Bilhete | null {
  const [corpo = '', assinatura = ''] = texto.split('.'), certa = assinar(segredo, corpo), dada = Buffer.from(assinatura, 'base64url');
  if (dada.length !== certa.length || !timingSafeEqual(dada, certa)) return null;
  const [consulta, conta, ate] = JSON.parse(Buffer.from(corpo, 'base64url').toString());
  return ate > agora ? { consulta, conta } : null;
}
