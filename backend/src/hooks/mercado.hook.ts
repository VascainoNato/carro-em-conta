import { LARGURAS_FAIXA, MAXIMO_FAIXAS, MINIMO_ANUNCIOS, MINIMO_DIAS_HISTORICO, MINIMO_POR_ANO, MINIMO_SAIDAS } from '../config/regras.ts';
import { nomeVersao } from '../config/versoes.ts';
import type { DistanciaDistrito, FaixaPreco, PontoAno, PontoDia, PrecosMercado, Proximidade, QualidadeDados, ResumoMercado, SaidasMercado, Veiculo, VeiculoBruto } from '../types/mercado.types.ts';

export const avaliarQualidade = (anuncios: number): QualidadeDados =>
  anuncios === 0 ? 'sem-dados' : anuncios < MINIMO_ANUNCIOS ? 'poucos-dados' : 'suficiente';

/** Conta os carros por faixa de preço, com limites redondos. Os poucos preços muito altos juntam-se na última faixa. */
export function agruparPrecos(ordenados: number[], incluir: number | null = null): FaixaPreco[] {
  if (!ordenados.length) return [];
  const n = ordenados.length, topo = ordenados[n < 30 ? n - 1 : Math.floor(0.97 * (n - 1))]!;
  const min = Math.min(ordenados[0]!, incluir ?? Infinity), max = Math.max(topo, incluir ?? 0);
  const contar = (l: number) => Math.floor(max / l) - Math.floor(min / l) + 1;
  const largura = LARGURAS_FAIXA.find(l => contar(l) <= MAXIMO_FAIXAS) ?? LARGURAS_FAIXA.at(-1)!;
  const inicio = Math.floor(min / largura) * largura, total = contar(largura), fim = inicio + total * largura;
  return Array.from({ length: total }, (_, i) => {
    const de = inicio + i * largura, aberta = i === total - 1 && ordenados[n - 1]! >= fim, ate = aberta ? null : de + largura;
    return { de, ate, quantos: ordenados.filter(p => p >= de && (ate === null || p < ate)).length };
  });
}

export function tratarResumo(p: PrecosMercado, s: SaidasMercado): ResumoMercado {
  return {
    anuncios: p.anuncios, mediana: p.mediana, de: p.de, ate: p.ate, baixaram: p.baixaram,
    percentagemBaixaram: p.anuncios && p.dias >= MINIMO_DIAS_HISTORICO ? Math.round(100 * p.baixaram / p.anuncios) : null,
    saidasDoMercado: s.saidas,
    diasAteSair: s.saidas >= MINIMO_SAIDAS ? s.dias : null,
    faixas: agruparPrecos(p.precos),
  };
}

export const tratarDias = (dias: PontoDia[]) => (dias.length >= MINIMO_DIAS_HISTORICO ? dias : null);

/** Média das diferenças entre anos seguidos, só com anos que tenham anúncios suficientes. */
export function calcularDiferencaPorAno(anos: PontoAno[]): number | null {
  const bons = new Map(anos.filter(a => a.anuncios >= MINIMO_POR_ANO).map(a => [a.ano, a.mediana]));
  const difs = [...bons].flatMap(([ano, m]) => (bons.has(ano - 1) ? [m - bons.get(ano - 1)!] : []));
  return difs.length ? Math.round(difs.reduce((s, d) => s + d, 0) / difs.length) : null;
}

/** A TheCarApi junta vários sites: na tabela interessa o site onde o anúncio está. */
export function nomeOrigem(fonte: string, url: string): string {
  if (!fonte.startsWith('thecarapi_')) return fonte;
  const host = URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : '';
  return host.endsWith('.pt') || host === 'standvirtual.com' ? host.replace(/\.(pt|com)$/, '') : 'thecarapi';
}

/** Distância de um carro. null quando o anúncio não diz o distrito ou a pessoa não indicou o concelho. */
export const distanciaDe = (v: { distrito: string | null }, d: DistanciaDistrito[]): number | null => d.find(x => x.distrito === v.distrito)?.km ?? null;

/** O próprio distrito é sempre o primeiro da lista de distâncias. */
export const contarProximidade = (d: DistanciaDistrito[], total: number, noDistrito: number, semDistrito: number): Proximidade | null =>
  d[0] ? { distrito: d[0].distrito, noDistrito, fora: total - noDistrito - semDistrito, semDistrito } : null;

export const tratarVeiculo = (v: VeiculoBruto, distancias: DistanciaDistrito[] = []): Veiculo => ({
  id: v.id, modelo: v.modelo, versao: [v.variante && nomeVersao(v.modelo, v.variante), v.versao].filter(Boolean).join(' ') || null, ano: v.ano, km: v.km, combustivel: v.combustivel, caixa: v.caixa, preco: v.preco,
  baixou: Math.max(0, v.preco_inicial - v.preco), diasAnunciado: v.dias, diasMinimo: v.desde_o_inicio, fonte: nomeOrigem(v.fonte, v.url), url: v.url,
  distrito: v.distrito, distanciaKm: distanciaDe(v, distancias),
});
