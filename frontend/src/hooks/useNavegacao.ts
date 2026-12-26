"use client";

import { usePathname } from "next/navigation";
import { noPainel } from "@/lib/sentido";
import { useConta } from "./useConta";

/** Onde se está e o que o cabeçalho e os menus mostram a quem tem, ou não tem, sessão. */
export function useNavegacao() {
  const caminho = usePathname();
  const { conta } = useConta();
  /** O tipo de conta, quando se está dentro do painel. */
  const painel = conta && noPainel(caminho) ? conta.tipo : null;
  return { caminho, comSessao: conta !== null, painel, lateral: painel !== null };
}
