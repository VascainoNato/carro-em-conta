"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { descarregar } from "@/lib/descarregar";
import { desenharPaginas } from "@/lib/leitorPdf";
import { criarPdf } from "@/services/partilha.service";
import type { CorpoPdf } from "@/types/partilha.types";

const AMPLIACOES = [1, 1.5, 2, 3];

/** O PDF só se pede quando a janela abre. O mesmo documento, aberto outra vez, já está pronto. */
export function useVerPdf(corpo: CorpoPdf) {
  const [aberta, setAberta] = useState(false);
  const [nivel, setNivel] = useState(0);
  // O Next guarda o estado das páginas de onde se sai.
  useEffect(() => () => { setAberta(false); setNivel(0); }, []);
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["pdf", corpo], queryFn: async () => { const pdf = await criarPdf(corpo); return { ...pdf, paginas: await desenharPaginas(pdf.ficheiro) }; },
    enabled: aberta, retry: false, staleTime: Infinity, gcTime: 0, meta: { discreto: true },
  });
  return {
    abrir: () => setAberta(true),
    janela: {
      aberta, fechar: () => { setAberta(false); setNivel(0); },
      paginas: data?.paginas ?? null, erro: error && !isFetching ? error.message : null, tentar: () => { void refetch(); },
      ampliacao: AMPLIACOES[nivel],
      ampliar: nivel < AMPLIACOES.length - 1 ? () => setNivel(nivel + 1) : null,
      reduzir: nivel > 0 ? () => setNivel(nivel - 1) : null,
      descarregar: data ? () => descarregar(data) : null,
    },
  };
}
