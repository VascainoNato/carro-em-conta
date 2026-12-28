"use client";

import { useCallback, useState } from "react";
import { Cortina } from "@/components/cenas/Cortina";

/** Entrada do site. Aparece uma vez por visita e nunca para quem pediu menos movimento. */
export function Abertura() {
  const [fechada, setFechada] = useState(false);
  const fechar = useCallback(() => setFechada(true), []);
  return fechada ? null : <Cortina className="abertura" fechar={fechar} />;
}
