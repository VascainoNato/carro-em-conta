import { create } from "zustand";
import type { FiltroConsultas, JanelaConsulta, SeparadorConsultas } from "@/types/consulta.types";
import type { Operacao } from "@/types/simulacao.types";

/** O que se escolheu ao ver as consultas. Os dados ficam no React Query. */
interface EstadoPainel {
  separador: SeparadorConsultas; filtro: FiltroConsultas; /** Já se carregou em "Ver mais". */ todas: boolean;
  /** A janela aberta sobre uma consulta. "lista" é onde se abriu: o Next guarda as páginas anteriores, e só uma a mostra. */ gerir: { janela: JanelaConsulta; id: string; lista: string } | null;
  /** A linha que está a sair do ecrã. */ aSair: string | null; /** O que acabou de se fazer. */ aviso: string | null;
  /** Para onde levam os carros sugeridos a quem ainda não consultou nenhum. */ operacao: Operacao;
  /** De quem se veem as consultas da loja. Vazio: de todos. */ consultasDe: string;
}
const CONSULTAS = { separador: "ativas" as const, filtro: "todas" as const, todas: false, gerir: null, aSair: null, aviso: null, operacao: "comprar" as const };
export const usePainelStore = create<EstadoPainel>()(() => ({ ...CONSULTAS, consultasDe: "" }));

export const verSeparador = (separador: SeparadorConsultas) => usePainelStore.setState({ separador, aviso: null });
export const filtrarConsultas = (filtro: FiltroConsultas) => usePainelStore.setState({ filtro, todas: false });
export const verTodas = () => usePainelStore.setState({ todas: true });
export const gerirConsulta = (gerir: EstadoPainel["gerir"]) => usePainelStore.setState(gerir ? { gerir, aviso: null } : { gerir });
export const tirarLinha = (aSair: string | null) => usePainelStore.setState({ aSair });
export const avisarConsultas = (aviso: string | null) => usePainelStore.setState({ aviso });
export const reporConsultas = () => usePainelStore.setState(CONSULTAS);
export const verConsultasDe = (consultasDe: string) => usePainelStore.setState({ consultasDe });
export const escolherOperacao = (operacao: Operacao) => usePainelStore.setState({ operacao });
