import robotsParser from 'robots-parser';
import { extrairListagem } from './extrair.ts';
import type { AnuncioLido } from '../types/anuncio.types.ts';
import type { FonteWeb, Resultado } from '../types/coletor.types.ts';

const espera = (ms: number) => new Promise(r => setTimeout(r, ms));
export class Bloqueio extends Error {}

export function agente(contacto = process.env.CONTACTO) {
  if (!contacto || contacto.includes('exemplo')) throw new Error('Defina CONTACTO no .env: o robô tem de se identificar.');
  return `PrecoMargemBot/0.1 (+${contacto})`;
}

/** Pede uma página. Se o site recusar, pára: não há proxies nem forma de contornar bloqueios. */
async function pedir(url: string, ua: string, pedido: typeof fetch): Promise<string> {
  for (let t = 1; ; t++) {
    let r: Response;
    try {
      r = await pedido(url, { headers: { 'user-agent': ua, 'accept-language': 'pt-PT' }, signal: AbortSignal.timeout(30_000) });
    } catch (e) { if (t === 3) throw e; await espera(5000 * t); continue; }
    if ([401, 403, 429].includes(r.status)) throw new Bloqueio(`${r.status} em ${url}`);
    if (r.status >= 500 && t < 3) { await espera(5000 * t); continue; }
    if (!r.ok) throw new Error(`${r.status} em ${url}`);
    return r.text();
  }
}

export async function recolherWeb(f: FonteWeb, op: { ua: string; pedido?: typeof fetch; maxPaginas?: number; pausaMs?: number }): Promise<Resultado> {
  const pedido = op.pedido ?? fetch, tudo = new Map<string, AnuncioLido>(), notas: string[] = [];
  const max = Math.min(op.maxPaginas ?? Infinity, f.maxPaginas), pausa = op.pausaMs ?? f.pausaMs;
  try {
    const rUrl = new URL('/robots.txt', f.listagens[0]).href;
    const robots = (robotsParser as unknown as (u: string, t: string) => { isAllowed(u: string, ua: string): boolean | undefined })(rUrl, await pedir(rUrl, op.ua, pedido));
    for (const [i, modelo] of f.listagens.entries()) {
      for (let p = 1; ; p++) {
        if (p > max) { if (f.limiteDoSite || max < f.maxPaginas) notas.push(`Listagem ${i + 1} chegou ao limite de ${max} páginas`); break; }
        const url = modelo.replace('{pagina}', String(p));
        if (robots.isAllowed(url, op.ua) === false) throw new Bloqueio(`robots.txt não permite ${url}`);
        const lidos = extrairListagem(await pedir(url, op.ua, pedido), url, f.linkAnuncio);
        if (!lidos.length && p === 1 && f.listagens.length === 1) throw new Error('Nenhum anúncio na 1.ª página: a estrutura do site mudou?');
        const antes = tudo.size;
        for (const a of lidos) tudo.set(a.idExterno, a);
        await espera(pausa);
        // Uma página vazia, ou só com anúncios já vistos depois da 3.ª, indica o fim.
        if (!lidos.length || (p > 3 && tudo.size === antes)) break;
      }
    }
  } catch (e) { notas.push((e instanceof Bloqueio ? 'Bloqueado: ' : 'Erro: ') + (e as Error).message); }
  return { anuncios: [...tudo.values()], completa: !notas.length, nota: notas.join('; ') || null };
}
