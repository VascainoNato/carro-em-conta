"use client";

import { useSyncExternalStore } from "react";
import type { Periodo } from "@/types/entrada.types";

/** Dia das 8h às 18h, noite das 20h às 6h, e o nascer ou o pôr do sol pelo meio. */
export const periodoDe = (hora: number): Periodo => (hora >= 8 && hora < 18 ? "dia" : hora >= 6 && hora < 20 ? "crepusculo" : "noite");

const ouvir = (avisar: () => void) => {
  const relogio = setInterval(avisar, 60_000);
  return () => clearInterval(relogio);
};

/** A altura do dia no relógio de quem visita. No servidor não se sabe a hora: começa de noite e acerta logo no browser. */
export const usePeriodo = () => useSyncExternalStore(ouvir, () => periodoDe(new Date().getHours()), () => "noite" as const);
