import { create } from "zustand";

/** O tempo de o ecrã se fechar. Só depois se muda de página, por trás (ver "partida" em globals.css). */
export const TAPAR = 550;

interface Partida { /** O nome na matrícula, enquanto o carro está no ecrã. */ placa: string | null; /** O que o painel tem a dizer a quem acabou de chegar. */ aviso: string | null }
export const usePartida = create<Partida>()(() => ({ placa: null, aviso: null }));

/** O carro parte com o nome da pessoa e abre a página nova. Com menos movimento pedido, muda logo. */
export function partir(placa: string, aviso: string | null, aoTapar: () => void) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { usePartida.setState({ placa: null, aviso }); return aoTapar(); }
  usePartida.setState({ placa, aviso });
  setTimeout(aoTapar, TAPAR);
}
export const terminarPartida = () => usePartida.setState({ placa: null });
export const esquecerAviso = () => usePartida.setState({ aviso: null });
