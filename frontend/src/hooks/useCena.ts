"use client";

import { useCallback, useState } from "react";

/** Quanto já se percorreu de uma secção mais alta do que o ecrã, de 0 a 1. Chega ao fim um pouco antes, para se ver o último passo. */
export function progresso(topo: number, altura: number, ecra: number) {
  const caminho = (altura - ecra) * 0.92;
  return caminho <= 0 ? 0 : Math.min(1, Math.max(0, -topo / caminho));
}
export const passoEm = (p: number, total: number) => Math.min(total - 1, Math.floor(p * total));

/** Liga uma secção ao scroll. A posição vai direta para o CSS (--p); o ecrã só volta a desenhar quando muda o passo. */
export function useCena(total: number) {
  const [passo, setPasso] = useState(0);
  const cena = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    let pedido = 0;
    const medir = () => {
      pedido = 0;
      const r = el.getBoundingClientRect(), p = progresso(r.top, r.height, window.innerHeight);
      el.style.setProperty("--p", p.toFixed(4));
      setPasso(passoEm(p, total));
    };
    const pedir = () => { pedido ||= requestAnimationFrame(medir); };
    pedir();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => { cancelAnimationFrame(pedido); window.removeEventListener("scroll", pedir); window.removeEventListener("resize", pedir); };
  }, [total]);
  return { cena, passo };
}
