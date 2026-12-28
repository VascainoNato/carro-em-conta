import { create } from "zustand";

/** A janela que confirma a saída da conta. É uma só para o site todo: os menus e a página da conta apenas a abrem. */
export const useSaidaStore = create<{ aberta: boolean }>()(() => ({ aberta: false }));
export const pedirSaida = () => useSaidaStore.setState({ aberta: true });
export const fecharSaida = () => useSaidaStore.setState({ aberta: false });
