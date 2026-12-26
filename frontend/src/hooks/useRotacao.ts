"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const CONSULTA = "(prefers-reduced-motion: reduce)";
const ouvir = (avisar: () => void) => {
  const m = window.matchMedia(CONSULTA);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
};

export const seguinte = (atual: number, total: number) => (atual + 1) % total;

/** Passa de um texto ao seguinte de tempos a tempos. Para quem pediu menos movimento, fica sempre no primeiro. */
export function useRotacao(total: number, espera: number) {
  const semMovimento = useSyncExternalStore(ouvir, () => window.matchMedia(CONSULTA).matches, () => true);
  const [{ atual, anterior }, setPosicao] = useState<{ atual: number; anterior: number | null }>({ atual: 0, anterior: null });
  const ligada = !semMovimento && anterior === null;

  useEffect(() => {
    if (!ligada) return;
    const relogio = setInterval(() => {
      // Num separador escondido, espera que a pessoa volte.
      if (!document.hidden) setPosicao((p) => ({ atual: seguinte(p.atual, total), anterior: p.atual }));
    }, espera);
    return () => clearInterval(relogio);
  }, [ligada, total, espera]);

  return {
    atual, anterior,
    terminar: () => setPosicao((p) => ({ ...p, anterior: null })),
  };
}
