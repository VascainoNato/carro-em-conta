import { create } from "zustand";

/** A janela para enviar uma consulta a stands e os que se tiraram da escolha. Os stands ficam no React Query. */
interface EstadoStands { aberta: boolean; retirados: string[] }
const INICIO: EstadoStands = { aberta: false, retirados: [] };
export const useStandsStore = create<EstadoStands>()(() => INICIO);
export const abrirStands = () => useStandsStore.setState({ aberta: true, retirados: [] });
export const alternarStand = (id: string) => useStandsStore.setState(({ retirados: r }) => ({ retirados: r.includes(id) ? r.filter((x) => x !== id) : [...r, id] }));
export const reporStands = () => useStandsStore.setState(INICIO);
