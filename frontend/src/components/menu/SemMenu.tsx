"use client";

import { useLayoutEffect } from "react";
import { esconderMenu } from "@/stores/cabecalho.store";

/** Enquanto está no ecrã, a página ocupa-o todo, sem o menu lateral, como em Editar conta. */
export function SemMenu() {
  useLayoutEffect(() => { esconderMenu(true); return () => esconderMenu(false); }, []);
  return null;
}
