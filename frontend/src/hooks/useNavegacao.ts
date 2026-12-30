"use client";

import { usePathname } from "next/navigation";
import { noPainel } from "@/lib/sentido";
import { useCabecalhoStore } from "@/stores/cabecalho.store";
import { useConta } from "./useConta";
import { usePorLer } from "./useLigacaoChat";

/** Onde se está e o que o cabeçalho e os menus mostram a quem tem, ou não tem, sessão. */
export function useNavegacao() {
  const caminho = usePathname();
  const { conta: daSessao } = useConta(), semMenu = useCabecalhoStore((s) => s.semMenu);
  // A página inicial é de visitante, mesmo no instante em que a sessão ainda está a terminar (ver useSaida.ts).
  const conta = caminho === "/" ? null : daSessao;
  /** A conta, quando se está dentro do painel. Os avisos que ocupam o ecrã todo ficam de fora (ver SemMenu.tsx). */
  const painel = conta && noPainel(caminho) && !semMenu ? conta : null;
  return { caminho, conta, comSessao: conta !== null, painel, lateral: painel !== null, semMenu, /** Mensagens do chat por ler. */ porLer: usePorLer() };
}
