import { create } from "zustand";
import type { Edicao } from "@/lib/colunas";

/** As colunas do quadro enquanto o lojista as muda. Só ficam gravadas quando ele guarda. */
interface EstadoColunas { edicao: Edicao | null; erros: Record<string, string>; /** A que se está a arrastar. */ aArrastar: string | null }
const INICIO: EstadoColunas = { edicao: null, erros: {}, aArrastar: null };
export const useColunasStore = create<EstadoColunas>()(() => INICIO);

export const abrirEdicao = (edicao: Edicao) => useColunasStore.setState({ ...INICIO, edicao });
export const fecharEdicao = () => useColunasStore.setState(INICIO);
/** Mudar qualquer coisa limpa os erros: os nomes repetidos dependem uns dos outros. */
export const editar = (f: (e: Edicao) => Edicao) => useColunasStore.setState((s) => (s.edicao ? { edicao: f(s.edicao), erros: {} } : s));
export const mostrarErros = (erros: Record<string, string>) => useColunasStore.setState({ erros });
export const pegarColuna = (aArrastar: string | null) => useColunasStore.setState({ aArrastar });
