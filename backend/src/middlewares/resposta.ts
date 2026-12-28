import type { Response } from 'express';
import type { RespostaSucesso } from '../types/api.types.ts';

/** Igual para toda a gente e só muda com uma recolha: pode ficar guardada no navegador e na rede de quem aloja o site. */
export function responderPublico<T>(res: Response, dados: T, meta?: Record<string, unknown>) {
  res.setHeader('cache-control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  responder(res, dados, meta);
}

export function responder<T>(res: Response, dados: T, meta?: Record<string, unknown>) {
  const corpo: RespostaSucesso<T> = { sucesso: true, dados, ...(meta && { meta }) };
  res.json(corpo);
}
