import type { Fatia, MetaPagina } from '../types/pagina.types.ts';

export const saltar = ({ pagina, porPagina }: Fatia) => (pagina - 1) * porPagina;
/** Uma lista vazia tem uma página. */
export const metaDaPagina = (total: number, { pagina, porPagina }: Fatia): MetaPagina & Record<string, unknown> => ({ total, pagina, paginas: Math.max(1, Math.ceil(total / porPagina)) });
