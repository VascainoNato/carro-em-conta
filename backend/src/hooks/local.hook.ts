import { limpar } from '../config/marcas.ts';
import { PRECISOES, type Local, type LocalPostal, type Ponto, type Porta, type Precisao } from '../types/local.types.ts';

/** A fonte escreve "R D AFONSO HENRIQUES", e a pessoa "Rua Dom Afonso Henriques, 9". */
const IGUAIS: Record<string, string> = {
  r: 'rua', av: 'avenida', avda: 'avenida', pc: 'praca', pca: 'praca', lg: 'largo', tv: 'travessa', trav: 'travessa', estr: 'estrada', est: 'estrada', cc: 'calcada', calc: 'calcada', al: 'alameda', bc: 'beco', qta: 'quinta', urb: 'urbanizacao', br: 'bairro',
  d: 'dom', dr: 'doutor', dra: 'doutora', eng: 'engenheiro', prof: 'professor', gen: 'general', cel: 'coronel', cap: 'capitao', pe: 'padre', s: 'sao', sto: 'santo', sta: 'santa',
}, LIGACOES = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
const palavras = (texto: string) => limpar(texto).split(/[^a-z0-9]+/).filter(p => p && !LIGACOES.has(p)).map(p => IGUAIS[p] ?? p);
const algarismos = (t: string) => { const n = /^\d+/.exec(t)?.[0]; return n ? Number(n) : null; };

/** Quilómetros em linha reta. */
export function quilometros([a, b]: Ponto, [c, d]: Ponto): number {
  const r = Math.PI / 180, h = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** A porta da morada ou, sem ela, a mais próxima da mesma rua. O número é o que vem a seguir ao nome: em "Rua 25 de Abril, 12" é o 12. */
function naRua(morada: string, portas: Porta[]): { precisao: 'porta' | 'rua'; ponto: Ponto } | null {
  const escrita = palavras(morada);
  let rua: string[] = [];
  const daRua: Porta[] = [];
  for (const p of portas) {
    const nome = palavras(p.rua);
    if (!nome.length || nome.length < rua.length || nome.some((x, i) => x !== escrita[i])) continue;
    if (nome.length > rua.length) { rua = nome; daRua.length = 0; }
    daRua.push(p);
  }
  if (!daRua.length) return null;
  const numero = escrita.slice(rua.length).map(algarismos).find(n => n !== null) ?? null;
  if (numero === null) return { precisao: 'rua', ponto: daRua[Math.floor(daRua.length / 2)]!.ponto };
  const longe = (p: Porta) => Math.abs((algarismos(limpar(p.numero)) ?? Infinity) - numero);
  const perto = daRua.reduce((a, b) => (longe(b) < longe(a) ? b : a));
  return { precisao: longe(perto) === 0 ? 'porta' : 'rua', ponto: perto.ponto };
}

const SEM_LOCAL: Local = { precisao: 'concelho', ponto: null };
/** O ponto mais certo que se conhece desta morada, sem passar da precisão máxima. "aceita" recusa os pontos que não podem estar certos. */
export function localDaMorada(morada: string, { centro, centroDe, portas }: LocalPostal, maxima: Precisao, aceita: (p: Ponto) => boolean): Local {
  const pode = (p: Precisao) => PRECISOES.indexOf(p) >= PRECISOES.indexOf(maxima), r = pode('rua') ? naRua(morada, portas) : null;
  if (r && pode(r.precisao) && aceita(r.ponto)) return r;
  return centro && centroDe && pode(centroDe) && aceita(centro) ? { precisao: centroDe, ponto: centro } : SEM_LOCAL;
}
