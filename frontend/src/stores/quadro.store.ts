import { create } from "zustand";
import type { Dias } from "@/types/ecra.types";
import type { Acao } from "@/types/processo.types";

/** O que se escolheu ver no quadro, e a ação que está à espera de dados. As consultas ficam no React Query. */
interface EstadoQuadro {
  /** Vazio: de todos. */ pessoa: string; dias: Dias;
  /** Quantas se veem em cada coluna. */ quantos: Record<string, number>;
  /** No telemóvel, só se vê uma. */ coluna: string;
  /** O cartão que se está a arrastar, e para onde pode ir. */ aArrastar: { id: string; versao: number; acoes: Acao[]; destinos: string[] } | null;
  /** A janela aberta. Com várias ações, a pessoa escolhe primeiro. "escolhida" é a chave: ver chaveDaAcao. */ janela: { id: string; acoes: Acao[]; escolhida?: string } | null;
  /** A consulta de que se está a preparar uma proposta. */ proposta: string | null;
  aviso: string | null;
}
const INICIO: EstadoQuadro = { pessoa: "", dias: "30", quantos: {}, coluna: "consultas", aArrastar: null, janela: null, proposta: null, aviso: null };
export const useQuadroStore = create<EstadoQuadro>()(() => INICIO);

/** Outra escolha volta a mostrar só os primeiros de cada coluna. */
export const filtrarQuadro = (f: Partial<Pick<EstadoQuadro, "pessoa" | "dias">>) => useQuadroStore.setState({ ...f, quantos: {} });
export const verMais = (coluna: string, quantos: number) => useQuadroStore.setState((s) => ({ quantos: { ...s.quantos, [coluna]: quantos } }));
export const verColuna = (coluna: string) => useQuadroStore.setState({ coluna });
export const arrastar = (aArrastar: EstadoQuadro["aArrastar"]) => useQuadroStore.setState({ aArrastar });
export const abrirJanelaProcesso = (janela: EstadoQuadro["janela"]) => useQuadroStore.setState({ janela, ...(janela && { aviso: null }) });
export const abrirJanelaProposta = (proposta: string | null) => useQuadroStore.setState({ proposta, ...(proposta && { aviso: null }) });
export const escolherAcao = (escolhida: string | undefined) => useQuadroStore.setState((s) => ({ janela: s.janela && { ...s.janela, escolhida } }));
export const avisarQuadro = (aviso: string | null) => useQuadroStore.setState({ aviso });
export const reporQuadro = () => useQuadroStore.setState(INICIO);
/** Ao largar um cartão numa coluna, já se escolheu: só estas não precisam de mais nada. */
export const semJanela = (acoes: Acao[]) => acoes.length === 1 && (acoes[0] === "propor" || acoes[0] === "mover");
