import { create } from "zustand";

/** O que está aberto no cabeçalho, o menu do telemóvel e a pesquisa nas consultas, e se a página esconde o menu lateral. */
interface EstadoCabecalho { menuAberto: boolean; pesquisaAberta: boolean; texto: string; semMenu: boolean }
export const useCabecalhoStore = create<EstadoCabecalho>()(() => ({ menuAberto: false, pesquisaAberta: false, texto: "", semMenu: false }));

export const mudarMenu = (menuAberto: boolean) => useCabecalhoStore.setState({ menuAberto });
export const esconderMenu = (semMenu: boolean) => useCabecalhoStore.setState({ semMenu });
export const mudarPesquisa = (pesquisaAberta: boolean) => useCabecalhoStore.setState({ pesquisaAberta });
export const escreverPesquisa = (texto: string) => useCabecalhoStore.setState({ texto });
/** Ao escolher uma consulta ou ao sair da conta, o campo fica limpo para a pesquisa seguinte. */
export const limparPesquisa = () => useCabecalhoStore.setState({ texto: "", pesquisaAberta: false });
