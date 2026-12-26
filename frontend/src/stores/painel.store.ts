import { create } from "zustand";
import type { FiltroConsultas } from "@/types/consulta.types";
import type { Operacao } from "@/types/simulacao.types";

/** O que se escolheu ao ver as consultas. Os dados ficam no React Query. */
interface EstadoPainel {
  filtro: FiltroConsultas; /** Já se carregou em "Ver mais". */ todas: boolean; /** A janela que confirma o "Apagar tudo". */ aPerguntar: boolean;
  /** Para onde levam os carros sugeridos a quem ainda não consultou nenhum. */ operacao: Operacao;
}
const CONSULTAS = { filtro: "todas" as const, todas: false, aPerguntar: false, operacao: "comprar" as const };
export const usePainelStore = create<EstadoPainel>()(() => CONSULTAS);

export const filtrarConsultas = (filtro: FiltroConsultas) => usePainelStore.setState({ filtro, todas: false });
export const verTodas = () => usePainelStore.setState({ todas: true });
export const perguntarApagar = (aPerguntar: boolean) => usePainelStore.setState({ aPerguntar });
export const reporConsultas = () => usePainelStore.setState(CONSULTAS);
export const escolherOperacao = (operacao: Operacao) => usePainelStore.setState({ operacao });
