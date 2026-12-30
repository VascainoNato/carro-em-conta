import { z } from 'zod';
import { PORTAS_POR_CODIGO } from '../config/local.ts';
import type { Porta } from '../types/local.types.ts';
import type { Moradas } from '../types/morada.types.ts';

const BASE = 'https://json.geoapi.pt/cp/';
const ESPERA_MS = 4000;
const ponto = z.tuple([z.number().min(30).max(43), z.number().min(-32).max(-6)]);
const resposta = z.object({
  Distrito: z.string().min(1), Concelho: z.string().min(1), Localidade: z.string().min(1),
  partes: z.array(z.object({ 'Artéria': z.string().nullish() })).catch([]),
  centro: ponto.nullable().catch(null), pontos: z.array(z.unknown()).catch([]),
});
const porta = z.object({ rua: z.string().trim().min(1).max(200), casa: z.string().trim().max(20).catch(''), coordenadas: ponto });
const zona = z.object({ centro: ponto.nullable().catch(null) });

/** GEO API PT: gratuita e sem chave. Recebe só o código postal, a partir do nosso servidor: a rua e o número comparam-se cá (ver local.hook.ts). */
export const criarMoradas = (pedido: typeof fetch = fetch): Moradas => {
  const ler = async (codigo: string): Promise<unknown> => {
    const r = await pedido(`${BASE}${codigo}?json=1`, { signal: AbortSignal.timeout(ESPERA_MS) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`a GEO API respondeu ${r.status}`);
    return r.json();
  };
  return {
    async procurar(codigo) {
      const lido = await ler(codigo);
      if (lido === null) return null;
      const d = resposta.parse(lido);
      const portas = d.pontos.flatMap((p): Porta[] => { const { success, data } = porta.safeParse(p); return success ? [{ rua: data.rua, numero: data.casa, ponto: data.coordenadas }] : []; });
      return { distrito: d.Distrito, concelho: d.Concelho, localidade: d.Localidade, ruas: [...new Set(d.partes.map(p => p['Artéria']?.trim() ?? '').filter(Boolean))], centro: d.centro, portas: portas.slice(0, PORTAS_POR_CODIGO) };
    },
    async centroDe(quatro) {
      const lido = await ler(quatro);
      return lido === null ? null : zona.parse(lido).centro;
    },
  };
};
