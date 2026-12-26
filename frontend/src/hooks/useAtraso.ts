"use client";

import { useEffect, useState } from "react";

/** Devolve o valor só depois de parar de mudar, para não fazer um pedido por tecla. */
export function useAtraso<T>(valor: T, ms = 250): T {
  const [atrasado, setAtrasado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setAtrasado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return atrasado;
}
