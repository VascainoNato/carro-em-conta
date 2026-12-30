import type { Prazo } from "./consulta.types";
import type { Dias, Tom } from "./ecra.types";
import type { Operacao } from "./simulacao.types";

/** Os pedidos de um particular aos stands (ver backend/PARTICULARES.md). */
export type EstadoSolicitacao = "aberta" | "pausada" | "encerrada";
export interface CarroPedido {
  marca: string; /** A null, todos os modelos da marca: a pessoa ainda não escolheu. */ modelo: string | null; ano: number | null; anoMin: number | null; anoMax: number | null;
  km: number | null; kmMin: number | null; kmMax: number | null; combustivel: string | null; caixa: string | null;
}
export type FaseAtendimento = "aceite" | "avaliar" | "preparar" | "proposta" | "conversa" | "confirmar" | "feito" | "recusada" | "desistiu";
/** Um stand que aceitou o pedido, e em que fase está. */
export interface RespostaStand { id: string; stand: string; concelho: string; fase: FaseAtendimento; desde: string; /** A última que enviou. */ proposta: { codigo: string; /** Só num intervalo. */ precoDe: number | null; preco: number; validaAte: string } | null; /** A conversa com este stand, se já a houver. */ conversa: string | null }
/** O que o particular responde a um stand. "falar" não é aceitar o preço. */
export type RespostaCliente = "falar" | "recusar" | "confirmar" | "ainda-nao";
export type ColunaPedidos = "espera" | "avaliacao" | "proposta" | "conversa" | "terminados";
/** Um stand que está a tratar do pedido ou, sem nenhum, o próprio pedido. */
export interface CartaoPedido { id: string; solicitacao: Omit<Solicitacao, "respostas">; resposta: RespostaStand | null; /** Quando chegou a esta coluna. */ desde: string }
/** O que o quadro mostra. Vazio é tudo. */
export interface FiltroQuadroPedidos { operacao: Operacao | ""; dias: Dias | "" }
/** O que se escolheu ver no histórico, como vai no endereço da página. O que falta não filtra. */
export interface FiltroSolicitacoes { estado?: EstadoSolicitacao; operacao?: Operacao; /** "2026-12-27". */ dataMin?: string; dataMax?: string }
export interface QuadroPedidos { colunas: { id: ColunaPedidos; cartoes: CartaoPedido[] }[] }
export interface Solicitacao {
  id: string; consulta: string; numero: string; operacao: Operacao; carro: CarroPedido; prazo: Prazo | null; /** Null: Portugal inteiro. */ zonas: string[] | null;
  estado: EstadoSolicitacao; criadaEm: string; mudouEm: string; /** A quantos chegou. */ stands: number; /** Os que aceitaram. */ respostas: RespostaStand[]; /** Perguntar se ainda há interesse. */ perguntar: boolean;
}
export interface OpcoesSolicitacao { pode: boolean; /** Só falta dizer que quer mesmo comprar ou vender, e quando. */ faltaIntencao: boolean; /** A zona da morada. */ zona: string; zonas: string[]; /** O que a pessoa disse na consulta. */ prazo: Prazo | null; solicitacao: Solicitacao | null }
export interface NovaSolicitacao { consulta: string; zonas: string[] | null }

/** Onde a pessoa quer receber propostas. */
export type Onde = "sua" | "escolher" | "todas";
export interface VistaSolicitacao {
  id: string; operacao: Operacao; nome: string; marca: string; etiquetas: string[]; estado: { nome: string; tom: Tom | null }; /** A quantos stands chegou. */ stands: string; quando: string; consulta: string;
  /** Null se já não se pode. */ mudarPara: "pausada" | "aberta" | null; encerrada: boolean; perguntar: boolean;
  respostas: VistaResposta[];
}
/** Um stand que respondeu, e o que a pessoa lhe pode dizer agora. */
export interface VistaResposta {
  id: string; stand: string; concelho: string; fase: { nome: string; tom: Tom | null }; quando: string; proposta: { href: string; preco: string; validade: string } | null;
  /** Vazio se não há nada a responder. */ podeDizer: RespostaCliente[]; conversa: string | null;
}
export interface VistaCartaoPedido {
  id: string; solicitacao: string; numero: string; operacao: Operacao; nome: string; consulta: string; encerrada: boolean; resposta: VistaResposta | null; /** O que o stand espera da pessoa. */ falta: string | null; /** Sem nenhum stand a tratar dele. */ espera: string; estado: { nome: string; tom: Tom | null }; quando: string;
}
