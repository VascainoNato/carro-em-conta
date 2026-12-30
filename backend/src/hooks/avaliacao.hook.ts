import { FAIXAS_KM, KM_POR_ANO, MINIMO_POR_BARRA, PARECIDOS_MINIMO, PARECIDOS_SUFICIENTES, PASSOS_PARECIDOS } from '../config/regras.ts';
import { descreverMini } from '../config/mini.ts';
import { juntarVersao, nomeFamilia, nomeVersao, ordemVersao, versoesProximas } from '../config/versoes.ts';
import type { Criterio, EntradaAvaliacao, MarcaCatalogo, ModeloCatalogo, Precos } from '../types/avaliacao.types.ts';
import type { PontoAno, PontoKm } from '../types/mercado.types.ts';

/** Um lado a null está em aberto. */
export const dentroDe = (v: number, min: number | null | undefined, max: number | null | undefined) => v >= (min ?? -Infinity) && v <= (max ?? Infinity);

interface Carro { modelo?: string; ano: number | null; km: number | null; preco: number }
/** O ano e os km exatos ou, sem eles, os limites do intervalo. */
type Alvo = Pick<EntradaAvaliacao, 'ano' | 'km' | 'anoMin' | 'anoMax' | 'kmMin' | 'kmMax'>;

/** O mesmo carro em vários sites, com preços diferentes: fica o mais barato. Um km redondo pode ser coincidência. */
export function semRepetidos<T extends Carro>(carros: T[]): T[] {
  const vistos = new Set<string>();
  return [...carros].sort((a, b) => a.preco - b.preco).filter(c => {
    if (!c.km || c.km % 1000 === 0) return true;
    const chave = `${c.modelo ?? ''}|${c.ano}|${c.km}`;
    return !vistos.has(chave) && Boolean(vistos.add(chave));
  });
}

/** Tira o próprio carro da comparação, também quando está noutro site com outro preço. Com um km redondo só sai se o preço for igual, porque pode ser coincidência. */
export const semEstes = <T extends Carro & { id?: string }>(carros: T[], estes: (Pick<Carro, 'ano' | 'km'> & { id?: string; preco: number | null })[]): T[] =>
  carros.filter(c => !estes.some(e => (e.id !== undefined && e.id === c.id) || (c.km !== null && c.ano === e.ano && c.km === e.km && (c.km % 1000 !== 0 || c.preco === e.preco))));

/** Dentro de um intervalo, todos os anos e todos os km servem por igual. */
export const distancia = (c: Carro, alvo: Alvo) => (alvo.ano === null ? 0 : Math.abs((c.ano ?? 0) - alvo.ano) * KM_POR_ANO) + (alvo.km === null ? 0 : Math.abs((c.km ?? 0) - alvo.km));

export function criterioDe(alvo: Alvo, p: (typeof PASSOS_PARECIDOS)[number]): Criterio {
  const margem = Math.max(p.km, (alvo.km ?? 0) * p.percentagem);
  return {
    ...(alvo.ano === null ? { anoMin: alvo.anoMin ?? null, anoMax: alvo.anoMax ?? null } : { anoMin: alvo.ano - p.anos, anoMax: alvo.ano + p.anos }),
    ...(alvo.km === null ? { kmMin: alvo.kmMin ?? null, kmMax: alvo.kmMax ?? null } : { kmMin: Math.max(0, Math.round(alvo.km - margem)), kmMax: Math.round(alvo.km + margem) }),
  };
}

/** Usa o critério mais apertado que dê exemplos suficientes. Só alarga o que é exato: um intervalo é a pessoa que o escolhe. Devolve do mais parecido para o menos e, em caso de empate, pela ordem em que vieram. */
export function escolherParecidos<T extends Carro>(carros: T[], alvo: Alvo): { criterio: Criterio; parecidos: T[]; passo: number } {
  let escolha!: { criterio: Criterio; parecidos: T[]; passo: number };
  for (const [passo, p] of PASSOS_PARECIDOS.entries()) {
    const criterio = criterioDe(alvo, p);
    const parecidos = carros.filter(c => c.ano !== null && c.km !== null && dentroDe(c.ano, criterio.anoMin, criterio.anoMax) && dentroDe(c.km, criterio.kmMin, criterio.kmMax));
    escolha = { criterio, parecidos, passo };
    if (parecidos.length >= PARECIDOS_SUFICIENTES || (alvo.ano === null && alvo.km === null)) break;
  }
  return { ...escolha, parecidos: escolha.parecidos.sort((a, b) => distancia(a, alvo) - distancia(b, alvo)) };
}

/** Só os carros da versão pedida. Se forem poucos, mesmo com o ano e os km alargados, junta as versões mais próximas, uma a uma. */
export function escolherPorVersao<T extends Carro & { variante: string | null }>(brutos: T[], alvo: Alvo, variante: string | null) {
  const escolher = (versoes: string[]) => {
    const carros = semRepetidos(variante ? brutos.filter(c => c.variante !== null && versoes.includes(c.variante)) : brutos);
    return { carros, ...escolherParecidos(carros, alvo) };
  };
  const usadas = variante ? [variante] : [];
  let r = escolher(usadas);
  for (const outra of variante ? versoesProximas(variante, brutos.flatMap(c => c.variante ?? [])) : []) {
    if (r.parecidos.length >= PARECIDOS_SUFICIENTES) break;
    usadas.push(outra);
    r = escolher(usadas);
  }
  return { ...r, juntas: usadas.slice(1).filter(v => r.parecidos.some(c => c.variante === v)) };
}

/** Recebe os carros do mais parecido para o menos. Escolhe até "maximo" do distrito e outros tantos de fora, do mais perto para o mais longe; sem distrito, ficam no fim. */
export function ordenarPorDistancia<T>(carros: T[], km: (c: T) => number | null, maximo: number): T[] {
  const perto = carros.filter(c => km(c) === 0), fora = carros.filter(c => km(c) !== 0);
  return [...perto.slice(0, maximo), ...fora.sort((a, b) => (km(a) ?? Infinity) - (km(b) ?? Infinity) || 0).slice(0, maximo)];
}

/** Recebe os preços por ordem. Interpola, tal como o percentile_cont do PostgreSQL. */
export function calcularPrecos(ordenados: number[]): Precos {
  const em = (q: number) => {
    const i = q * (ordenados.length - 1), base = Math.floor(i), a = ordenados[base]!;
    return Math.round(a + (i - base) * ((ordenados[base + 1] ?? a) - a));
  };
  return { baixo: em(0.25), mercado: em(0.5), alto: em(0.75), media: Math.round(ordenados.reduce((s, p) => s + p, 0) / ordenados.length) };
}

/** Preço do meio em cada ano. */
export function precosPorAno(carros: Carro[]): PontoAno[] {
  const anos = [...new Set(carros.flatMap(c => c.ano ?? []))].sort((a, b) => a - b);
  return anos.map(ano => { const precos = carros.filter(c => c.ano === ano).map(c => c.preco).sort((a, b) => a - b); return { ano, mediana: calcularPrecos(precos).mercado, anuncios: precos.length }; });
}

/** Preço do meio em cada faixa de km. Deixa de fora as faixas com poucos carros. */
export function precosPorKm(carros: Carro[]): PontoKm[] {
  return FAIXAS_KM.flatMap((de, i) => {
    const ate = FAIXAS_KM[i + 1] ?? null;
    const precos = carros.filter(c => c.km !== null && c.km >= de && (ate === null || c.km < ate)).map(c => c.preco).sort((a, b) => a - b);
    return precos.length >= MINIMO_POR_BARRA ? [{ de, ate, mediana: calcularPrecos(precos).mercado, anuncios: precos.length }] : [];
  });
}

const TODAS = 'Todas as versões';

/** A linha do modelo todo e, por baixo, as versões com carros suficientes para dar um preço. */
function juntarVersoes(modelo: string, linhas: LinhaCatalogo[]): (ModeloCatalogo & { ordem: number })[] {
  const anuncios = linhas.reduce((s, l) => s + l.anuncios, 0), versoes = linhas.filter(l => l.variante && l.anuncios >= PARECIDOS_MINIMO);
  if (!versoes.length) return [{ modelo, anuncios, grupo: null, versao: null, parte: false, ordem: 0 }];
  const grupo = nomeFamilia(modelo);
  return [{ modelo, anuncios, grupo, versao: TODAS, parte: false, ordem: -1 },
    ...versoes.map(l => ({ modelo: juntarVersao(modelo, l.variante), anuncios: l.anuncios, grupo, versao: nomeVersao(modelo, l.variante!), parte: true, ordem: ordemVersao(l.variante!) }))];
}

interface LinhaCatalogo { marca: string; modelo: string; variante: string | null; anuncios: number }
export function agruparCatalogo(linhas: LinhaCatalogo[]): MarcaCatalogo[] {
  const marcas = new Map<string, Map<string, LinhaCatalogo[]>>();
  for (const l of linhas) {
    const modelos = marcas.get(l.marca) ?? new Map<string, LinhaCatalogo[]>();
    marcas.set(l.marca, modelos.set(l.modelo, [...(modelos.get(l.modelo) ?? []), l]));
  }
  return [...marcas].map(([marca, modelos]) => {
    const lista = marca === 'Mini'
      ? [...modelos].map(([modelo, l]) => ({ modelo, anuncios: l.reduce((s, x) => s + x.anuncios, 0), parte: false, ...descreverMini(modelo) })).sort((a, b) => a.ordem - b.ordem)
      : [...modelos].flatMap(([modelo, l]) => juntarVersoes(modelo, l).sort((a, b) => a.ordem - b.ordem));
    return { marca, modelos: lista.map(({ modelo, anuncios, grupo, versao, parte }) => ({ modelo, anuncios, grupo, versao, parte })) };
  });
}
