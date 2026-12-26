import { z } from 'zod';
import { DESCONTO_PADRAO } from '../config/regras.ts';

const euros = z.number().min(0).max(5_000_000);

export const simulacaoSchema = z.object({
  perfil: z.enum(['lojista', 'particular']),
  operacao: z.enum(['comprar', 'vender']),
  mediana: euros.positive(),
  objetivo: euros,
  reparacao: euros.default(0),
  preco: euros.nullable().default(null),
  desconto: z.number().min(0).max(0.5).default(DESCONTO_PADRAO),
  iva: z.boolean().default(true),
}).refine(e => !(e.perfil === 'lojista' && e.operacao === 'vender' && e.preco === null),
  { path: ['preco'], message: 'Indique quanto pagou pelo carro' });
