"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useLayoutEffect } from "react";
import { sentidoDe } from "@/lib/sentido";
import { mostrou, viajar } from "@/lib/viagem";
import type { CarroEscolhido } from "@/types/percurso.types";

/** O carro escolhido na página inicial segue no endereço até ao formulário. */
export function useCarroEscolhido(): CarroEscolhido {
  const p = useSearchParams();
  return { marca: p.get("marca") ?? undefined, modelo: p.get("modelo") ?? undefined, ano: p.get("ano") ?? undefined };
}

/** O primeiro passo da lista é o que aparece sem nada no endereço. O passo fica no endereço, para o botão de voltar do browser recuar um passo em vez de sair do formulário. "aoMudar" corre quando o ecrã antigo já não se vê. */
export function usePasso<P extends string>(passos: readonly [P, ...P[]]): [P, (passo: P, aoMudar?: () => void) => void] {
  const caminho = usePathname();
  const pedido = useSearchParams().get("passo");
  const passo = passos.find((p) => p === pedido) ?? passos[0];
  useLayoutEffect(() => {
    mostrou({ passo: pedido ?? "" });
    return () => mostrou({ passo: "" });
  }, [pedido]);
  return [passo, (novo, aoMudar) => {
    const destino = novo === passos[0] ? caminho : `${caminho}?passo=${novo}`;
    viajar(sentidoDe(window.location.href, destino), destino, () => {
      window.history.pushState(null, "", destino);
      aoMudar?.();
    });
  }];
}
