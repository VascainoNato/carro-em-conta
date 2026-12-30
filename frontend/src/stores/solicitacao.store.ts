import { create } from "zustand";
import type { Operacao } from "@/types/simulacao.types";
import type { ColunaPedidos, FiltroQuadroPedidos, Onde, RespostaCliente } from "@/types/solicitacao.types";

/** A janela para pedir propostas e o que se faz às que já existem. Os dados ficam no React Query. */
interface EstadoSolicitacoes {
  aberta: boolean; onde: Onde; zonas: string[]; /** A pessoa autorizou o envio. */ confirmo: boolean;
  /** A que se está a encerrar. */ aEncerrar: { id: string; nome: string; /** Acabou de fechar negócio com um stand: pergunta-se pelos outros. */ negocio?: boolean } | null; aviso: string | null;
  /** O que se vai responder a um stand, à espera de confirmação. */ aResponder: AResponder | null;
  /** No telemóvel, o quadro mostra uma coluna de cada vez. Null: a primeira com pedidos. */ coluna: ColunaPedidos | null; /** O painel dos filtros do histórico. Os que estão em uso vão no endereço. */ filtrosAbertos: boolean; filtros: FiltroQuadroPedidos;
}
export interface AResponder { solicitacao: string; nome: string; /** O que a pessoa pediu. */ operacao: Operacao; atendimento: string; stand: string; resposta: RespostaCliente }
export const SEM_FILTROS: FiltroQuadroPedidos = { operacao: "", dias: "" };
const INICIO: EstadoSolicitacoes = { aberta: false, onde: "sua", zonas: [], confirmo: false, aEncerrar: null, aviso: null, aResponder: null, coluna: null, filtrosAbertos: false, filtros: SEM_FILTROS };
export const useSolicitacaoStore = create<EstadoSolicitacoes>()(() => INICIO);
export const abrirPedido = () => useSolicitacaoStore.setState({ ...INICIO, aberta: true });
/** Mudar a zona pede outra confirmação: a que se deu era para outros stands. */
export const escolherOnde = (onde: Onde) => useSolicitacaoStore.setState({ onde, confirmo: false });
export const alternarZona = (zona: string) => useSolicitacaoStore.setState(({ zonas: z }) => ({ zonas: z.includes(zona) ? z.filter((x) => x !== zona) : [...z, zona], confirmo: false }));
export const confirmarEnvio = (confirmo: boolean) => useSolicitacaoStore.setState({ confirmo });
export const pedirEncerrar = (aEncerrar: EstadoSolicitacoes["aEncerrar"]) => useSolicitacaoStore.setState((s) => ({ aEncerrar, aviso: aEncerrar ? null : s.aviso }));
export const pedirResposta = (aResponder: AResponder | null) => useSolicitacaoStore.setState((s) => ({ aResponder, aviso: aResponder ? null : s.aviso }));
export const filtrarQuadro = (f: Partial<FiltroQuadroPedidos>) => useSolicitacaoStore.setState((s) => ({ filtros: { ...s.filtros, ...f }, coluna: null, aviso: null }));
export const verColunaPedidos = (coluna: ColunaPedidos) => useSolicitacaoStore.setState({ coluna });
export const verFiltrosSolicitacoes = (filtrosAbertos: boolean) => useSolicitacaoStore.setState({ filtrosAbertos });
export const avisarSolicitacoes = (aviso: string | null) => useSolicitacaoStore.setState({ aviso });
export const reporSolicitacoes = () => useSolicitacaoStore.setState(INICIO);
