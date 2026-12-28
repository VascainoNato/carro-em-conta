import { z } from 'zod';

/** Quantos itens se podem pedir de cada vez. São as escolhas do site. */
export const POR_PAGINA = [10, 20, 50] as const;

/** Os campos de qualquer lista com páginas. Juntar com z.object({ ...paginacao(20), ... }). */
export const paginacao = (padrao: (typeof POR_PAGINA)[number]) => ({
  pagina: z.coerce.number().int().min(1).max(100_000).default(1),
  porPagina: z.coerce.number().pipe(z.literal([...POR_PAGINA], 'Escolha 10, 20 ou 50 itens por página.')).default(padrao),
});
