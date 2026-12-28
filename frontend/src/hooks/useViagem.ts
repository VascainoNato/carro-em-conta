"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useLayoutEffect, type MouseEvent } from "react";
import { eDaConta, sentidoDe } from "@/lib/sentido";
import { ecraDe, mostrou, mudaDeEcra, viajar } from "@/lib/viagem";
import { PAINEL } from "./useConta";

/** O destino do clique, se for uma ligação normal para outra página do site. */
export function destinoDe(e: Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "target">, atual: Location): URL | null {
  const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
  if (!a || a.target || a.hasAttribute("download") || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const url = new URL(a.href, atual.href);
  return url.origin === atual.origin ? url : null;
}

interface Entrada { index: number; url: string | null }
interface Navegacao extends EventTarget { currentEntry: Entrada | null; entries: () => Entrada[] }
/** O histórico do browser, para distinguir "voltar" de "avançar". Nem todos os browsers o dão. */
const navegacao = () => (window as { navigation?: Navegacao }).navigation;

/** A página de onde a pessoa veio, se for deste site e não for a mesma. As da conta não contam: voltariam umas às outras sem fim. */
function paginaAnterior() {
  const n = navegacao(), anterior = n?.entries()[(n.currentEntry?.index ?? 0) - 1];
  const caminho = anterior?.url ? ecraDe(anterior.url).caminho : "";
  return anterior?.url && caminho !== location.pathname && !eDaConta(caminho) ? new URL(anterior.url) : null;
}

/** Qualquer mudança de ecrã passa pela animação: ligações, placas de "Voltar" e botões do browser. */
export function useViagem(caminho: string, comSessao: boolean) {
  const router = useRouter();
  // Quando isto corre, a página nova já está no ecrã.
  useLayoutEffect(() => mostrou({ caminho }), [caminho]);

  // Com sessão, a página inicial dá logo lugar ao painel (ver useSaida.ts): não se anima uma página que não fica.
  const dePassagem = useEffectEvent((endereco: string) => comSessao && ecraDe(endereco).caminho === "/");

  // Os botões do browser. É preciso chegar antes do Next, que trocaria logo a página: guarda-se o aviso e entrega-se já dentro da animação.
  useEffect(() => {
    let repetido = false, indice = navegacao()?.currentEntry?.index, endereco = location.href;
    // Também conta os passos do formulário, que mudam o endereço sem mudar de página.
    const avancou = (e: Event) => {
      if ((e as Event & { navigationType: string | null }).navigationType === "traverse") return;
      indice = navegacao()?.currentEntry?.index;
      endereco = location.href;
    };
    const mudouHistorico = (e: PopStateEvent) => {
      if (repetido) return;
      const agora = navegacao()?.currentEntry?.index;
      const sentido = indice === undefined || agora === undefined ? sentidoDe(endereco, location.href) : agora < indice ? "tras" : "frente";
      indice = agora;
      endereco = location.href;
      // Em alguns telemóveis, o gesto de voltar já traz a sua própria animação.
      if (e.hasUAVisualTransition || !mudaDeEcra(location.href) || dePassagem(location.href)) return;
      e.stopImmediatePropagation();
      viajar(sentido, location.href, () => {
        repetido = true;
        window.dispatchEvent(new PopStateEvent("popstate", { state: e.state }));
        repetido = false;
      });
    };
    navegacao()?.addEventListener("currententrychange", avancou);
    window.addEventListener("popstate", mudouHistorico, true);
    return () => {
      navegacao()?.removeEventListener("currententrychange", avancou);
      window.removeEventListener("popstate", mudouHistorico, true);
    };
  }, []);

  return (e: MouseEvent) => {
    let url = destinoDe(e, window.location);
    if (!url) return;
    const voltar = (e.target as Element).closest<HTMLElement>("[data-voltar]");
    // Vai até à página anterior como qualquer ligação. Recuar no histórico dependia do browser e às vezes não animava.
    if (voltar && voltar.dataset.voltar !== "fixo") url = paginaAnterior() ?? url;
    // Com sessão, o início é o painel.
    if (comSessao && url.pathname === "/") url = new URL(PAINEL, url);
    if (!mudaDeEcra(url.href)) return;
    // Impede a mudança imediata do Next; o resto do clique, como fechar o menu, continua.
    e.preventDefault();
    const destino = url.pathname + url.search + url.hash;
    viajar(voltar ? "tras" : sentidoDe(location.href, destino), destino, () => router.push(destino));
  };
}
