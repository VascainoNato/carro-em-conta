/** As mesmas quantidades que a API aceita, uma por cada luz do semáforo (backend/src/schemas/pagina.schema.ts). */
export const POR_PAGINA = [10, 20, 50] as const;
export type PorPagina = (typeof POR_PAGINA)[number];

/** O que qualquer lista com páginas entrega ao componente Paginacao. */
export interface VistaPaginas {
  pagina: number; paginas: number; total: number; porPagina: PorPagina;
  mudarPagina: (pagina: number) => void; mudarPorPagina: (porPagina: PorPagina) => void;
}

/** Sete lugares chegam para a primeira, a última e as que estão à volta da atual. */
export const LUGARES = 7;
/** As páginas que se podem escolher, sempre no mesmo número para nada saltar ao mudar de página. Null são as reticências. */
export function paginasAVista(pagina: number, paginas: number): (number | null)[] {
  const seguidas = (de: number, n: number) => Array.from({ length: n }, (_, i) => de + i);
  if (paginas <= LUGARES) return seguidas(1, paginas);
  if (pagina <= 4) return [...seguidas(1, 5), null, paginas];
  if (pagina >= paginas - 3) return [1, null, ...seguidas(paginas - 4, 5)];
  return [1, null, ...seguidas(pagina - 1, 3), null, paginas];
}

/** Para as listas que já vêm completas da API, por serem sempre curtas. */
export function cortarPagina<T>(lista: T[], pedida: number, porPagina: number) {
  const paginas = Math.max(1, Math.ceil(lista.length / porPagina)), pagina = Math.min(pedida, paginas);
  return { linhas: lista.slice((pagina - 1) * porPagina, pagina * porPagina), total: lista.length, pagina, paginas };
}
