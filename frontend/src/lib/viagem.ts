import { naMesmaJornada, noPainel, type Sentido } from "./sentido";

/** Se o ecrã novo demorar mais do que isto, muda-se sem animação. O browser desiste sozinho aos 4 s. */
const LIMITE = 3500;

/** O que está mesmo no ecrã. O endereço muda antes, por isso quem mostra a página é que avisa. */
const visivel = { caminho: "", passo: "" };
export const mostrou = (parte: Partial<typeof visivel>) => { Object.assign(visivel, parte); };

/** A página e o passo de um endereço. O resto, como o carro escolhido, não muda de ecrã. */
export function ecraDe(endereco: string) {
  const url = new URL(endereco, "http://site");
  return { caminho: url.pathname, passo: url.searchParams.get("passo") ?? "" };
}
const iguais = (a: typeof visivel, b: typeof visivel) => a.caminho === b.caminho && a.passo === b.passo;
export const mudaDeEcra = (destino: string) => !iguais(ecraDe(destino), visivel);

/** O menu lateral está no ecrã de onde se sai (mesmo que o telemóvel o esconda) e continua no ecrã para onde se vai. */
export const mantemMenu = (destino: string) => document.getElementById("menu-lateral") !== null && noPainel(destino);

const esperar = () => new Promise((r) => setTimeout(r, 16));
let atual: ViewTransition | undefined;

/**
 * O carro puxa o nome do site e o ecrã novo (ver "viagem" em globals.css): para a direita ao avançar, para a esquerda ao voltar.
 * Num browser sem esta função, ou com menos movimento pedido, muda logo. Dentro de criar conta também (ver naMesmaJornada). Entre duas páginas com menu lateral, o cabeçalho e o menu ficam parados e o carro puxa só o que está à direita. Se uma delas não o tem, muda o ecrã todo.
 */
export function viajar(sentido: Sentido, destino: string, mudar: () => void) {
  const { caminho } = ecraDe(destino);
  if (naMesmaJornada(visivel.caminho, caminho)) return mudar();
  if (!("startViewTransition" in document) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return mudar();
  const raiz = document.documentElement, ecra = ecraDe(destino);
  // Antes de o browser fotografar o ecrã antigo, para o cabeçalho e o menu ficarem de fora dessa fotografia.
  raiz.toggleAttribute("data-parados", mantemMenu(caminho));
  const viagem = document.startViewTransition(async () => {
    raiz.dataset.viagem = "";
    raiz.dataset.sentido = sentido;
    mudar();
    const inicio = performance.now();
    while (!iguais(ecra, visivel) && performance.now() - inicio < LIMITE) await esperar();
    if (!iguais(ecra, visivel)) return viagem.skipTransition();
    // Dá tempo a que o ecrã novo volte ao topo.
    await esperar();
  });
  atual = viagem;
  viagem.ready.catch(() => {});
  // Se entretanto começou outra viagem, é ela que arruma.
  viagem.finished.catch(() => {}).finally(() => { if (atual === viagem) { delete raiz.dataset.viagem; delete raiz.dataset.parados; } });
}
