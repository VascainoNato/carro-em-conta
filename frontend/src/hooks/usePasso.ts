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
export function usePasso<P extends string>(passos: readonly [P, ...P[]], /** O que o endereço tem sempre, como "ver=anuncio". */ fixo = ""): [P, (passo: P, aoMudar?: () => void) => void] {
  const caminho = usePathname();
  const pedido = useSearchParams().get("passo");
  const passo = passos.find((p) => p === pedido) ?? passos[0];
  useLayoutEffect(() => {
    mostrou({ passo: pedido ?? "" });
    return () => mostrou({ passo: "" });
  }, [pedido]);
  // O pedido de cliente a que se está a responder segue de passo em passo.
  const cliente = useSearchParams().get("pedido");
  return [passo, (novo, aoMudar) => {
    const resto = new URLSearchParams({ ...(novo !== passos[0] && { passo: novo }), ...(cliente && { pedido: cliente }) }).toString();
    const parametros = [fixo, resto].filter(Boolean).join("&"), destino = parametros ? `${caminho}?${parametros}` : caminho;
    viajar(sentidoDe(window.location.href, destino), destino, () => {
      window.history.pushState(null, "", destino);
      aoMudar?.();
    });
  }];
}
