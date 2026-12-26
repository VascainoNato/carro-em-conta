import { z } from 'zod';
import { lerDistrito } from '../config/distritos.ts';
import { LIGACAO } from '../config/ligacoes.ts';
import type { PesquisaApi } from '../config/modelos.ts';
import type { AnuncioLido } from '../types/anuncio.types.ts';
import type { Resultado } from '../types/coletor.types.ts';

const BASE = 'https://api.thecarapi.com/api/v1/classifieds/listings';
const POR_PAGINA = 100;
/** Abaixo disto é prestação mensal ou preço de chamariz. O mesmo mínimo do leitor de páginas. */
const PRECO_MINIMO = 300;
/** A API não passa daqui numa pesquisa. */
const MAXIMO = 5000;
/** A lista mexe enquanto é lida. Abaixo desta parte do total, a recolha conta como parcial. */
const MINIMO_LIDO = 0.98;
// Só o necessário para o cálculo e para ordenar por distância: ficam de fora fotografia, cor e vendedor.
/** A API continua a entregar anúncios que já não encontra nos sites. Sem serem vistos há mais dias do que isto, não contam. */
export const DIAS_SEM_SER_VISTO = 3;
const CAMPOS = 'last_seen_at,reference_id,title,model,engine,year,price_eur,mileage_km,fuel_norm,gearbox_norm,country_code,region,source_url,source_url_redirect';

const ligacao = z.string().regex(LIGACAO).nullish().catch(null);
const numero = z.number().nullish();
const resposta = z.object({
  data: z.object({ items: z.array(z.object({
    reference_id: z.string().min(1), title: z.string(), model: z.string().nullish(), engine: z.string().nullish(), year: numero, price_eur: numero, mileage_km: numero,
    fuel_norm: z.string().nullish(), gearbox_norm: z.string().nullish(), country_code: z.string().nullish(), region: z.string().nullish().catch(null), last_seen_at: z.string().nullish(), source_url: ligacao, source_url_redirect: ligacao,
  })) }),
  pagination: z.object({ total: numero, next_cursor: z.string().nullish() }),
});
type Item = z.infer<typeof resposta>['data']['items'][number];

export const PREFIXO = 'thecarapi';
export const nomeFonteApi = (m: PesquisaApi) => `${PREFIXO}_${m.nome}`;
/** Chave recusada ou limite atingido: não vale a pena pedir as pesquisas seguintes. */
export class SemAcesso extends Error {}

export function chaveApi(chave = process.env.THECARAPI_CHAVE) {
  if (!chave) throw new Error('Defina THECARAPI_CHAVE no .env.');
  return chave;
}

export function lerCombustivel(norma?: string | null, motor?: string | null): string | null {
  const s = `${norma || motor || ''}`.toLowerCase();
  return /hybrid/.test(s) ? 'hibrido' : /electric/.test(s) ? 'eletrico' : /diesel/.test(s) ? 'diesel' : /lpg/.test(s) ? 'gpl' : /petrol|gasoline/.test(s) ? 'gasolina' : null;
}

const vistoHaPouco = (data: string | null | undefined, agora: number) => {
  // A API escreve a hora em UTC, sem o indicar.
  const visto = data ? Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(data) ? data : `${data}Z`) : NaN;
  return agora - visto <= DIAS_SEM_SER_VISTO * 86_400_000;
};

/** null quando o anúncio é velho, não há um preço a sério ("sob consulta") ou a ligação ao anúncio, ou quando não é de Portugal. */
export function lerItem(i: Item, m: PesquisaApi, agora = Date.now()): AnuncioLido | null {
  const url = i.source_url ?? i.source_url_redirect;
  if (!i.price_eur || i.price_eur < PRECO_MINIMO || !url || i.country_code?.toLowerCase() !== 'pt') return null;
  if (!vistoHaPouco(i.last_seen_at, agora)) return null;
  if (m.anoMin && (!i.year || i.year < m.anoMin)) return null;
  const combustivel = lerCombustivel(i.fuel_norm, i.engine);
  const g = i.gearbox_norm?.toLowerCase();
  return {
    idExterno: i.reference_id, url, titulo: i.title.replace(/\s+/g, ' ').trim(), preco: Math.round(i.price_eur),
    ano: i.year || null, km: i.mileage_km == null ? null : Math.round(i.mileage_km), combustivel,
    caixa: g === 'manual' ? 'manual' : g === 'automatic' ? 'automatica' : null, marca: m.marca, modelo: m.lerModelo(i.title, i.model ?? null, combustivel) ?? undefined,
    distrito: lerDistrito(i.region),
  };
}

const espera = (ms: number) => new Promise(r => setTimeout(r, ms));

async function pedir(url: URL, chave: string, pedido: typeof fetch, pausaMs: number) {
  for (let t = 1; ; t++) {
    let r: Response;
    try {
      r = await pedido(url, { headers: { 'X-API-Key': chave }, signal: AbortSignal.timeout(30_000) });
    } catch (e) { if (t === 3) throw e; await espera(pausaMs * 10 * t); continue; }
    if ([401, 402, 403, 429].includes(r.status)) throw new SemAcesso(`a TheCarApi respondeu ${r.status} (chave recusada ou limite de pedidos atingido)`);
    if (r.status >= 500 && t < 3) { await espera(pausaMs * 10 * t); continue; }
    if (!r.ok) throw new Error(`a TheCarApi respondeu ${r.status}`);
    const lido = resposta.safeParse(await r.json());
    if (!lido.success) throw new Error(`a resposta da TheCarApi mudou: ${lido.error.issues[0]?.path.join('.')}`);
    const resto = r.headers.get('x-ratelimit-remaining');
    return { ...lido.data, restantes: resto === null ? null : Number(resto) };
  }
}

export interface ResultadoApi extends Resultado { semAcesso: boolean; pedidos: number;
  /** Pedidos que restam hoje, segundo a API. */
  restantes: number | null }

/** Lê os anúncios de uma pesquisa em Portugal. Nunca lança: o que correr mal fica na nota e a recolha é parcial. */
export async function recolherApi(m: PesquisaApi, op: { chave: string; pedido?: typeof fetch; maxPaginas?: number; pausaMs?: number }): Promise<ResultadoApi> {
  const pausaMs = op.pausaMs ?? 250, vistos = new Set<string>(), anuncios = new Map<string, AnuncioLido>(), notas: string[] = [];
  let total: number | null = null, cursor: string | null | undefined, pedidos = 0, semAcesso = false, restantes: number | null = null;
  try {
    do {
      const url = new URL(BASE);
      url.search = new URLSearchParams({ country: 'pt', brand: m.brand, ...(m.model && { model: m.model }), ...(m.anoMin && { year_from: String(m.anoMin) }), resolve_urls: 'false', fields: CAMPOS,
        ...(cursor ? { cursor } : { limit: String(POR_PAGINA) }) }).toString();
      pedidos++;
      const r = await pedir(url, op.chave, op.pedido ?? fetch, pausaMs);
      restantes = r.restantes;
      total ??= r.pagination.total ?? null;
      // Meia recolha estragaria a data de início dos anúncios: se não cabe toda, fica para outro dia.
      const faltam = Math.ceil((total ?? 0) / POR_PAGINA) - 1;
      if (pedidos === 1 && !op.maxPaginas && r.restantes !== null && r.restantes < faltam) throw new Error(`faltam ${faltam} pedidos e hoje só restam ${r.restantes}`);
      for (const i of r.data.items) {
        vistos.add(i.reference_id);
        const a = lerItem(i, m);
        if (a) anuncios.set(a.idExterno, a);
      }
      cursor = r.data.items.length ? r.pagination.next_cursor : null;
      if (cursor) await espera(pausaMs);
    } while (cursor && pedidos < (op.maxPaginas ?? MAXIMO / POR_PAGINA));
    if (total === null) notas.push('A API não disse quantos anúncios existem');
    else if (vistos.size < total * MINIMO_LIDO) notas.push(`Lidos ${vistos.size} de ${total} anúncios`);
    if (vistos.size && !anuncios.size) notas.push('Nenhum anúncio visto há pouco tempo');
    if (!total) notas.push(`Nenhum anúncio de ${m.nome}: o nome mudou na API?`);
  } catch (e) {
    semAcesso = e instanceof SemAcesso;
    notas.push(`Erro: ${(e as Error).message}`);
  }
  return { anuncios: [...anuncios.values()], lidos: vistos.size, completa: !notas.length, nota: notas.join('; ') || null, semAcesso, pedidos, restantes };
}
