import type { RequestHandler } from 'express';
import { demasiadosPedidos } from './erroApi.ts';

const HORA = 3_600_000;

/** Limite por hora e por IP, em memória. O Next passa o X-Forwarded-For tal como o recebe, por isso só serve com um proxy à frente que o escreva. */
export function limitarIp(maximo: number, ligado: boolean): RequestHandler {
  const contas = new Map<string, { n: number; ate: number }>();
  return (req, _res, next) => {
    // O último valor é o do proxy; os anteriores podem vir do cliente.
    const ip = ligado ? String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() : '';
    if (!ip) return next();
    const agora = Date.now();
    if (contas.size > 10_000) for (const [k, v] of contas) if (v.ate <= agora) contas.delete(k);
    const c = contas.get(ip);
    if (!c || c.ate <= agora) contas.set(ip, { n: 1, ate: agora + HORA });
    else if (++c.n > maximo) throw demasiadosPedidos('Fez demasiados pedidos.', Math.ceil((c.ate - agora) / 1000));
    next();
  };
}
