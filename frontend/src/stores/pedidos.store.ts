import { create } from "zustand";
import type { AvisoPedidos, LugarMapa, PedidoCliente } from "@/types/pedido.types";

/** O que a loja está a ver no mapa dos pedidos. Os dados ficam no React Query; os filtros e o pedido aberto, no endereço. */
interface EstadoPedidos {
  /** Começa sempre no mapa. */ vista: "mapa" | "lista"; filtrosAbertos: boolean; /** Null até a pessoa mexer: o mapa começa na loja. */ lugar: LugarMapa | null;
  /** Sobe de cada vez que se pede para o mapa ir ao lugar. Quem só carrega numa zona que já está a ver não o move. */ voo: number;
  /** Os pedidos do pin em que se carregou. Null com o cartão fechado. */ cartao: string[] | null; /** Os que chegaram com o mapa aberto. */ novos: PedidoCliente[];
  /** À espera de confirmação: passar a atender um distrito, ou deixar de o fazer. */ aMudarDistrito: { zona: string; atender: boolean } | null;
  /** Os distritos marcados na janela. Null com ela fechada. */ distritos: string[] | null;
  aviso: AvisoPedidos | null;
  /** Na janela de um pedido: quem se escolheu para o tratar. Null se não se mexeu. */ responsavel: string | null; /** A confirmar que a loja deixa de o tratar. */ aDesistir: boolean;
  /** O pedido que se acabou de aceitar: a janela pergunta o que fazer a seguir. */ aceite: string | null; /** A simulação que, por agora, não se quer usar. */ adiada: string | null;
}
const INICIO: EstadoPedidos = { vista: "mapa", filtrosAbertos: false, lugar: null, voo: 0, cartao: null, novos: [], aMudarDistrito: null, distritos: null, aviso: null, responsavel: null, aDesistir: false, aceite: null, adiada: null };
export const usePedidosStore = create<EstadoPedidos>()(() => INICIO);
export const verVista = (vista: EstadoPedidos["vista"]) => usePedidosStore.setState({ vista, cartao: null });
export const verFiltrosPedidos = (filtrosAbertos: boolean) => usePedidosStore.setState({ filtrosAbertos });
/** Com outros filtros, o que estava aberto pode já não se ver. */
export const aoFiltrar = () => usePedidosStore.setState({ aviso: null, cartao: null, novos: [] });
/** Escolhe a zona da lista e leva lá o mapa. */
export const irPara = (lugar: LugarMapa) => usePedidosStore.setState((s) => ({ lugar, voo: s.voo + 1, cartao: null }));
/** Só escolhe a zona da lista: o mapa fica onde a pessoa o pôs. */
export const escolherLugar = (lugar: LugarMapa) => usePedidosStore.setState({ lugar, cartao: null });
export const verNoCartao = (cartao: string[] | null) => usePedidosStore.setState({ cartao });
export const anunciarNovos = (novos: PedidoCliente[]) => usePedidosStore.setState({ novos });
export const pedirMudarDistrito = (aMudarDistrito: EstadoPedidos["aMudarDistrito"]) => usePedidosStore.setState((s) => ({ aMudarDistrito, aviso: aMudarDistrito ? null : s.aviso }));
export const editarDistritos = (distritos: string[] | null) => usePedidosStore.setState((s) => ({ distritos, aviso: distritos ? null : s.aviso }));
export const alternarDistrito = (zona: string) => usePedidosStore.setState(({ distritos: d }) => ({ distritos: d && (d.includes(zona) ? d.filter((x) => x !== zona) : [...d, zona]) }));
export const avisarPedidos = (aviso: AvisoPedidos | null) => usePedidosStore.setState({ aviso });
export const reporPedidos = () => usePedidosStore.setState(INICIO);
export const escolherResponsavel = (responsavel: string | null) => usePedidosStore.setState({ responsavel });
export const confirmarDesistir = (aDesistir: boolean) => usePedidosStore.setState({ aDesistir });
export const marcarAceite = (aceite: string | null) => usePedidosStore.setState({ aceite });
export const adiarSimulacao = (adiada: string | null) => usePedidosStore.setState({ adiada });
