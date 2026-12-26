import { z } from 'zod';
import { concelhoSchema, filtroSchema } from './mercado.schema.ts';

/** Aceita cêntimos. */
const euros = z.number().min(0).max(5_000_000);

export const avaliacaoSchema = filtroSchema.pick({ marca: true, modelo: true, combustivel: true, caixa: true }).extend({
  operacao: z.enum(['comprar', 'vender']),
  ano: z.number().int().min(1950).max(2039),
  km: z.number().int().min(0).max(2_000_000),
  preco: euros.positive().nullable().default(null),
  reparacao: euros.default(0),
  concelho: concelhoSchema,
});
