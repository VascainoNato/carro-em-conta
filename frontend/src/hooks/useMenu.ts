"use client";

import { useEffect, useLayoutEffect } from "react";
import { mudarMenu, useCabecalhoStore } from "@/stores/cabecalho.store";
import { useNavegacao } from "./useNavegacao";

/** O menu do telemóvel. Fecha sozinho ao mudar de página ou quando as ligações já cabem no ecrã: no cabeçalho (o "md" do Tailwind) ou no menu lateral (o "lg"). */
export function useMenu() {
  const { caminho, lateral } = useNavegacao();
  const aberto = useCabecalhoStore((s) => s.menuAberto);
  useLayoutEffect(() => () => mudarMenu(false), [caminho]);
  useEffect(() => {
    const m = window.matchMedia(`(min-width: ${lateral ? 64 : 48}rem)`);
    const fechar = () => { if (m.matches) mudarMenu(false); };
    m.addEventListener("change", fechar);
    return () => m.removeEventListener("change", fechar);
  }, [lateral]);
  return { aberto, mudar: mudarMenu };
}
