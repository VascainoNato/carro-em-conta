import type { RequestHandler } from 'express';
import { demasiadosPedidos } from './erroApi.ts';
import { contaDe } from './sessao.ts';

/** Limite por conta, em memória. Usar depois de exigirSessao. */
export function limitarConta(maximo: number, segundos: number): RequestHandler {
  const contas = new Map<string, { n: number; ate: number }>();
  return (_req, res, next) => {
    const { id } = contaDe(res), agora = Date.now(), c = contas.get(id);
    if (contas.size > 10_000) for (const [k, v] of contas) if (v.ate <= agora) contas.delete(k);
    if (!c || c.ate <= agora) contas.set(id, { n: 1, ate: agora + segundos * 1000 });
    else if (++c.n > maximo) throw demasiadosPedidos('Está a enviar demasiado depressa.', Math.ceil((c.ate - agora) / 1000));
    next();
  };
}
