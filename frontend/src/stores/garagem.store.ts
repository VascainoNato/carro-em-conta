import { create } from "zustand";
import type { DiasParado, OrdemGaragem } from "@/types/garagem.types";

/** O que se escolheu ver na garagem e a janela aberta. Os carros ficam no React Query, e o carro aberto no endereço. */
interface EstadoGaragem {
  dias: DiasParado; ordem: OrdemGaragem;
  /** "carro" sem id é um carro novo. */ janela: { tipo: "carro"; id: string | null } | { tipo: "tirar" | "lembretes"; id: string } | { tipo: "stock" } | null;
  /** Em que passo está a janela do carro, a contar do zero. */ passo: number;
  aviso: string | null;
}
const INICIO: EstadoGaragem = { dias: "", ordem: "recentes", janela: null, passo: 0, aviso: null };
export const useGaragemStore = create<EstadoGaragem>()(() => INICIO);
export const filtrarGaragem = (f: Partial<Pick<EstadoGaragem, "dias" | "ordem">>) => useGaragemStore.setState(f);
export const abrirJanelaGaragem = (janela: EstadoGaragem["janela"]) => useGaragemStore.setState({ janela, ...(janela && { aviso: null, passo: 0 }) });
export const irParaPasso = (passo: number) => useGaragemStore.setState({ passo });
export const avisarGaragem = (aviso: string | null) => useGaragemStore.setState({ aviso });
export const reporGaragem = () => useGaragemStore.setState(INICIO);
