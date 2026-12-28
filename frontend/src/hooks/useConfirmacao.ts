"use client";

import { useState } from "react";
import { nomeModelo } from "@/lib/formatar";
import { perguntaIntervalo } from "@/lib/intervalo";
import type { Filtro, Limites } from "@/types/mercado.types";

/** Com um intervalo de anos largo demais, pergunta antes de pesquisar. "alterar" leva a pessoa ao campo do ano. */
export function useConfirmacao(alterar?: () => void) {
  const [espera, setEspera] = useState<{ texto: string; seguir: () => void } | null>(null);
  const fechar = () => setEspera(null);
  return {
    confirmar: (pedidos: (Pick<Filtro, "marca" | "modelo"> & Limites)[], seguir: () => void) => {
      const texto = perguntaIntervalo(pedidos, nomeModelo);
      if (texto) setEspera({ texto, seguir }); else seguir();
    },
    confirmacao: { texto: espera?.texto ?? null, fechar, continuar: () => { fechar(); espera?.seguir(); }, alterar: () => { fechar(); alterar?.(); } },
  };
}
export type Confirmacao = ReturnType<typeof useConfirmacao>["confirmacao"];
