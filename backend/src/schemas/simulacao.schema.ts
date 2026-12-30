import { z } from 'zod';
import { DESCONTO_PADRAO } from '../config/regras.ts';

const euros = z.number().min(0).max(5_000_000);

/** Ninguém ganha 100% do preço de venda. Acima de 81%, o IVA já não deixava nenhum preço chegar. */
const MAXIMOS: Record<string, number> = { percentagem: 100, 'percentagem-venda': 80 };
/** Só o lojista escreve uma percentagem. */
export const objetivoCerto = (c: { perfil?: string; objetivo: number; objetivoEm?: string | undefined }) => {
  const maximo = MAXIMOS[c.objetivoEm ?? ''];
  return maximo === undefined || (c.perfil !== 'particular' && c.objetivo <= maximo);
};
export const FALHA_OBJETIVO = 'A percentagem é só para profissionais: até 100 sobre o custo e até 80 sobre a venda.';

export const simulacaoSchema = z.object({
  perfil: z.enum(['lojista', 'particular']),
  operacao: z.enum(['comprar', 'vender']),
  mediana: euros.positive(),
  objetivo: euros,
  objetivoEm: z.enum(['euros', 'percentagem', 'percentagem-venda']).optional(),
  reparacao: euros.default(0),
  preco: euros.nullable().default(null),
  desconto: z.number().min(0).max(0.5).default(DESCONTO_PADRAO),
  iva: z.boolean().default(true),
}).refine(e => !(e.perfil === 'lojista' && e.operacao === 'vender' && e.preco === null),
  { path: ['preco'], message: 'Indique quanto pagou pelo veículo' })
  .refine(objetivoCerto, { path: ['objetivo'], message: FALHA_OBJETIVO });
