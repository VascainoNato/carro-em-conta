import { useState, type KeyboardEvent, type PointerEvent } from "react";

/** O que já tem o seu próprio gesto: aqui, carregar não desliza. */
const COM_GESTO = "[draggable=true], a, button, input, select, textarea, label";
/** Só depois disto é que se está a deslizar, e não a clicar. */
const FOLGA = 5;

/** Deslizar para os lados a arrastar o fundo com o rato, ou com as setas. Ao toque, o próprio navegador já desliza. */
export function useDeslizar(/** Quanto anda cada seta. */ passo: number) {
  const [origem, setOrigem] = useState<{ x: number; esquerda: number } | null>(null), [aDeslizar, setADeslizar] = useState(false);
  const parar = () => { setOrigem(null); setADeslizar(false); };
  return {
    aDeslizar,
    gestos: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        const caixa = e.currentTarget;
        // Carregar na barra de deslizar também chega aqui, abaixo do conteúdo.
        const naBarra = e.clientY > caixa.getBoundingClientRect().top + caixa.clientHeight;
        if (e.pointerType !== "mouse" || e.button !== 0 || naBarra || caixa.scrollWidth <= caixa.clientWidth || (e.target as Element).closest(COM_GESTO)) return;
        setOrigem({ x: e.clientX, esquerda: caixa.scrollLeft });
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (!origem) return;
        if (!e.buttons) return parar();
        const andou = e.clientX - origem.x;
        if (!aDeslizar) { if (Math.abs(andou) < FOLGA) return; e.currentTarget.setPointerCapture(e.pointerId); setADeslizar(true); }
        e.currentTarget.scrollLeft = origem.esquerda - andou;
      },
      onPointerUp: parar, onPointerCancel: parar,
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        if (e.target !== e.currentTarget || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
        e.preventDefault(); e.currentTarget.scrollBy({ left: e.key === "ArrowRight" ? passo : -passo, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      },
    },
  };
}
