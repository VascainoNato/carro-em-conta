import { z } from 'zod';
import type { Moradas } from '../types/morada.types.ts';

const BASE = 'https://json.geoapi.pt/cp/';
const ESPERA_MS = 4000;
const resposta = z.object({
  Distrito: z.string().min(1), Concelho: z.string().min(1), Localidade: z.string().min(1),
  partes: z.array(z.object({ 'Artéria': z.string().nullish() })).catch([]),
});

/** GEO API PT: gratuita e sem chave. Recebe só o código postal, a partir do nosso servidor. */
export const criarMoradas = (pedido: typeof fetch = fetch): Moradas => ({
  async procurar(codigo) {
    const r = await pedido(`${BASE}${codigo}?json=1`, { signal: AbortSignal.timeout(ESPERA_MS) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`a GEO API respondeu ${r.status}`);
    const d = resposta.parse(await r.json());
    return { distrito: d.Distrito, concelho: d.Concelho, localidade: d.Localidade, ruas: [...new Set(d.partes.map(p => p['Artéria']?.trim() ?? '').filter(Boolean))] };
  },
});
