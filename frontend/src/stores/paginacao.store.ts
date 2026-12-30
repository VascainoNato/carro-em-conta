import { create } from "zustand";
import { persist } from "zustand/middleware";
import { POR_PAGINA, type PorPagina } from "@/lib/paginas";

/** Todas as listas com páginas. Cada uma lembra-se da sua quantidade. */
export type Lista = "consultas" | "canceladas" | "links" | "loja" | "mercado" | "colaboradores" | "semelhantes" | "acessos-pessoas" | "acessos-links" | "garagem" | "avisos" | "solicitacoes" | "pedidos";
export const HABITUAL: Record<Lista, PorPagina> = { consultas: 20, canceladas: 20, links: 10, loja: 20, mercado: 10, colaboradores: 10, semelhantes: 10, "acessos-pessoas": 10, "acessos-links": 10, garagem: 10, avisos: 10, solicitacoes: 10, pedidos: 10 };

interface EstadoPaginacao {
  porPagina: Partial<Record<Lista, PorPagina>>;
  /** "de" é o que se estava a ver (o carro, a pessoa…): outra coisa começa na primeira página. */ paginas: Partial<Record<Lista, { de: string; pagina: number }>>;
}
const VAZIO: EstadoPaginacao = { porPagina: {}, paginas: {} };
export const usePaginacaoStore = create<EstadoPaginacao>()(persist(() => VAZIO, {
  name: "tabelauto-listas", version: 1,
  // A quantidade fica para a próxima visita. A página não: a lista pode ter mudado.
  partialize: ({ porPagina }) => ({ porPagina }),
  // O que está no navegador pode ter sido mexido: só entra o que a API aceita.
  merge: (guardado, atual) => {
    const lidas = Object.entries((guardado as Partial<EstadoPaginacao> | undefined)?.porPagina ?? {}).filter(([l, n]) => l in HABITUAL && POR_PAGINA.some((p) => p === n));
    return { ...atual, porPagina: Object.fromEntries(lidas) as EstadoPaginacao["porPagina"] };
  },
}));

export const irParaPagina = (lista: Lista, de: string, pagina: number) => usePaginacaoStore.setState((s) => ({ paginas: { ...s.paginas, [lista]: { de, pagina } } }));
/** Com outra quantidade, as páginas são outras: volta-se à primeira. */
export const mostrarPorPagina = (lista: Lista, porPagina: PorPagina) => usePaginacaoStore.setState((s) => ({ porPagina: { ...s.porPagina, [lista]: porPagina }, paginas: { ...s.paginas, [lista]: undefined } }));
export const reporPaginas = (...listas: Lista[]) => usePaginacaoStore.setState((s) => ({ paginas: { ...s.paginas, ...Object.fromEntries(listas.map((l) => [l, undefined])) } }));
