"use client";

import { useEffect, useEffectEvent } from "react";
import { cortarPagina, type PorPagina, type VistaPaginas } from "@/lib/paginas";
import { HABITUAL, irParaPagina, mostrarPorPagina, usePaginacaoStore, type Lista } from "@/stores/paginacao.store";

/** A página e a quantidade de uma lista. "de" identifica o que se está a ver: se mudar, volta-se à primeira página. */
export function usePaginacao(lista: Lista, de = "") {
  const porPagina = usePaginacaoStore((s) => s.porPagina[lista] ?? HABITUAL[lista]), guardada = usePaginacaoStore((s) => s.paginas[lista]);
  return {
    pagina: guardada?.de === de ? guardada.pagina : 1, porPagina,
    mudarPagina: (pagina: number) => irParaPagina(lista, de, pagina), mudarPorPagina: (n: PorPagina) => mostrarPorPagina(lista, n),
  };
}

/** O mesmo, para uma lista curta que já veio toda da API. */
export function usePaginaLocal<T>(lista: Lista, todas: T[], de?: string): { linhas: T[]; paginacao: VistaPaginas } {
  const escolha = usePaginacao(lista, de), { linhas, ...pagina } = cortarPagina(todas, escolha.pagina, escolha.porPagina);
  return { linhas, paginacao: { ...escolha, ...pagina } };
}

/** Se a página deixou de existir (cancelou-se a última linha, ou o endereço pede de mais), vai para a última que há. */
export function useRecuarPagina(pagina: number, paginas: number | undefined, mudarPagina: (pagina: number) => void) {
  const recuar = useEffectEvent((ultima: number) => mudarPagina(ultima)), ultima = paginas !== undefined && pagina > paginas ? paginas : null;
  useEffect(() => { if (ultima !== null) recuar(ultima); }, [ultima]);
}
