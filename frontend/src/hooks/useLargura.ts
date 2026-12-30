import { useEffect, useState, type RefObject } from "react";

/** A largura de um elemento no ecrã. "inicial" vale até se medir. */
export function useLargura(elemento: RefObject<HTMLElement | null>, inicial: number) {
  const [largura, setLargura] = useState(inicial);
  useEffect(() => {
    if (!elemento.current || typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(([e]) => { if (e.contentRect.width) setLargura(Math.round(e.contentRect.width)); });
    o.observe(elemento.current);
    return () => o.disconnect();
  }, [elemento]);
  return largura;
}
