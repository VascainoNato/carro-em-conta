import { create } from "zustand";

/** A avaria que tapa o ecrã. Sem avaria, null. */
interface EstadoErro { erro: { /** O número que aparece no registo do servidor. */ referencia: string | null } | null }
export const useErroStore = create<EstadoErro>()(() => ({ erro: null }));

export const mostrarErro = (referencia: string | null) => useErroStore.setState({ erro: { referencia } });
export const fecharErro = () => useErroStore.setState({ erro: null });
