"use client";

import { useQuery } from "@tanstack/react-query";
import { pode } from "@/lib/permissoes";
import { obterQuadro } from "@/services/processo.service";
import type { ColunaQuadro } from "@/types/processo.types";
import { useConta } from "./useConta";

/** O princípio de tudo o que é do quadro: quando algo muda, pede-se tudo outra vez, também as colunas. */
export const chaveProcessos = (contaId: string | undefined) => ["processos", contaId];
export const chaveColunas = (contaId: string | undefined) => [...chaveProcessos(contaId), "colunas"];
const NENHUMA: ColunaQuadro[] = [];

/** As colunas do quadro da loja, como o lojista as quer. */
export function useColunas() {
  const { conta } = useConta();
  const { data, error, refetch } = useQuery({ queryKey: chaveColunas(conta?.id), queryFn: ({ signal }) => obterQuadro(signal), enabled: pode(conta, "processos:usar"), retry: false, staleTime: 60_000, refetchOnWindowFocus: true, meta: { discreto: true } });
  return { quadro: data ?? null, /** Também as que a loja deixou de usar. */ todas: data?.colunas ?? NENHUMA, colunas: data?.colunas.filter((c) => c.ativa) ?? NENHUMA, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); } };
}
