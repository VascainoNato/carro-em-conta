import type { Request } from 'express';
import type { z } from 'zod';
import { ErroApi } from './erroApi.ts';

/** Valida uma parte do pedido e devolve-a já com os tipos certos. */
export function validar<T extends z.ZodType>(esquema: T, req: Request, parte: 'body' | 'query' | 'params'): z.output<T> {
  const r = esquema.safeParse(req[parte]);
  if (r.success) return r.data;
  throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.',
    r.error.issues.map(i => ({ campo: i.path.join('.'), mensagem: i.message })));
}
