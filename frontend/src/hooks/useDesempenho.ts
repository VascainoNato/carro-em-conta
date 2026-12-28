"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { montarDesempenho } from "@/lib/desempenho";
import { obterDesempenho } from "@/services/loja.service";
import { filtrarDesempenho, usePainelStore } from "@/stores/painel.store";
import { useConta } from "./useConta";

/** Os números da loja no período e pela pessoa escolhidos. As contas vêm feitas da API. */
export function useDesempenho() {
  const { conta } = useConta(), { desempenhoDe: pessoa, desempenhoDias: dias } = usePainelStore();
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ["loja", conta?.id, "desempenho", pessoa, dias], queryFn: ({ signal }) => obterDesempenho({ pessoa, dias: Number(dias) }, signal), placeholderData: keepPreviousData, retry: false, staleTime: 30_000, enabled: !!conta, meta: { discreto: true },
  });
  const vista = useMemo(() => data && montarDesempenho(data), [data]);
  return { vista, vazio: !!data && !data.totais.consultas && !data.totais.feitos && !data.totais.perdidos && !data.totais.pedidas, aMudar: isPlaceholderData, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); }, pessoa, dias, filtrar: filtrarDesempenho };
}
