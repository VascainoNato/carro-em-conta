"use client";

import { usePathname } from "next/navigation";
import { noPainel } from "@/lib/sentido";
import { useConta } from "./useConta";
import { usePorLer } from "./useLigacaoChat";

/** Onde se está e o que o cabeçalho e os menus mostram a quem tem, ou não tem, sessão. */
export function useNavegacao() {
  const caminho = usePathname();
  const { conta } = useConta();
  /** A conta, quando se está dentro do painel. */
  const painel = conta && noPainel(caminho) ? conta : null;
  return { caminho, comSessao: conta !== null, painel, lateral: painel !== null, /** Mensagens do chat por ler. */ porLer: usePorLer() };
}
