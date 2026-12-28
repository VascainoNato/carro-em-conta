"use client";

import { useEffect } from "react";

/**
 * Marca a página enquanto a pessoa anda por ela com a tecla Tab. É o que mostra o contorno nas opções dos menus (ver "foco-menu" em globals.css).
 * Os menus ficam sempre à vista: sem isto, o contorno ficava numa opção já usada, ao fechar uma janela ou ao voltar ao separador do browser.
 */
export function useTeclado() {
  useEffect(() => {
    const raiz = document.documentElement, largar = () => { delete raiz.dataset.teclado; };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Tab" && !e.ctrlKey && !e.metaKey) raiz.dataset.teclado = "";
      else if (["Enter", " ", "Escape"].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) largar();
    };
    window.addEventListener("keydown", tecla, true); window.addEventListener("pointerdown", largar, true); window.addEventListener("blur", largar);
    return () => { window.removeEventListener("keydown", tecla, true); window.removeEventListener("pointerdown", largar, true); window.removeEventListener("blur", largar); largar(); };
  }, []);
}
