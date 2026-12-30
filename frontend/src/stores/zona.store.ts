import { create } from "zustand";
import type { FiltroZona, GraficoAviso, Janela, ListaZona, Zona } from "@/types/zona.types";

/** O que se escolheu ver no Mercado e a janela aberta. As contas ficam no React Query, e o aviso aberto no endereço. */
interface EstadoZona {
  zona: Zona; dias: Janela; lista: ListaZona; /** Os filtros em uso. */ filtros: FiltroZona; filtrosAbertos: boolean;
  /** Onde procura o aviso que se está a criar. Começa na zona que se está a ver. */ zonaAviso: Zona;
  /** "novo" pode já trazer o carro da linha. */ janela: { tipo: "novo"; carro: { marca: string; modelo: string } | null } | { tipo: "eliminar"; id: string; nome: string } | null;
  /** O que se vê na evolução do aviso aberto. */ grafico: GraficoAviso;
  aviso: string | null;
}
const INICIO: EstadoZona = { zona: "distrito", dias: "30", lista: "mais", filtros: {}, filtrosAbertos: false, zonaAviso: "distrito", janela: null, grafico: "preco", aviso: null };
export const useZonaStore = create<EstadoZona>()(() => INICIO);
export const verZona = (f: Partial<Pick<EstadoZona, "zona" | "dias" | "lista" | "filtros" | "filtrosAbertos" | "zonaAviso" | "grafico">>) => useZonaStore.setState(f);
export const abrirJanelaZona = (janela: EstadoZona["janela"]) => useZonaStore.setState((s) => ({ janela, ...(janela && { aviso: null, zonaAviso: s.zona }) }));
export const avisarZona = (aviso: string | null) => useZonaStore.setState({ aviso });
export const reporZona = () => useZonaStore.setState(INICIO);
