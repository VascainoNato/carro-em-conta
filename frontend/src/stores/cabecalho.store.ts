import { create } from "zustand";

/** O que está aberto no cabeçalho: o menu do telemóvel e a pesquisa nas consultas. */
interface EstadoCabecalho { menuAberto: boolean; pesquisaAberta: boolean; texto: string }
export const useCabecalhoStore = create<EstadoCabecalho>()(() => ({ menuAberto: false, pesquisaAberta: false, texto: "" }));

export const mudarMenu = (menuAberto: boolean) => useCabecalhoStore.setState({ menuAberto });
export const mudarPesquisa = (pesquisaAberta: boolean) => useCabecalhoStore.setState({ pesquisaAberta });
export const escreverPesquisa = (texto: string) => useCabecalhoStore.setState({ texto });
/** Ao escolher uma consulta ou ao sair da conta, o campo fica limpo para a pesquisa seguinte. */
export const limparPesquisa = () => useCabecalhoStore.setState({ texto: "", pesquisaAberta: false });
