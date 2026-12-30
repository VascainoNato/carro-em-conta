import type { Interesse } from './consulta.types.ts';
import type { Precisao } from './local.types.ts';

export const ESTADOS_SOLICITACAO = ['aberta', 'pausada', 'encerrada'] as const;
export type EstadoSolicitacao = (typeof ESTADOS_SOLICITACAO)[number];

/** O carro que se mostra aos stands. Os preços e as contas da consulta não estão aqui, para nunca seguirem por engano. */
export interface CarroPedido {
  marca: string; /** A null, todos os modelos da marca: a pessoa ainda não escolheu. */ modelo: string | null; ano: number | null; anoMin: number | null; anoMax: number | null;
  km: number | null; kmMin: number | null; kmMax: number | null; combustivel: string | null; caixa: string | null;
}
/** O que um particular pediu, como ele próprio o vê. */
export interface Solicitacao {
  id: string; /** De que consulta veio, e o número dela. */ consulta: string; numero: string;
  operacao: 'comprar' | 'vender'; carro: CarroPedido; prazo: Interesse['prazo'];
  /** Null: Portugal inteiro. */ zonas: string[] | null;
  estado: EstadoSolicitacao; criadaEm: string; /** Quando passou ao estado que tem. */ mudouEm: string;
  /** A quantos stands chegou. */ stands: number; /** Os que aceitaram, e em que fase estão. */ respostas: RespostaStand[];
  /** Já passou muito tempo: o site pergunta se ainda há interesse. */ perguntar: boolean;
}
/** O que o particular vê de um stand que aceitou o pedido. O preço máximo, o lucro, as notas e o que se passa dentro da loja não podem entrar aqui. */
export interface RespostaStand {
  id: string; stand: string; concelho: string; fase: FaseAtendimento; /** Desde quando está nesta fase. */ desde: string;
  /** A última que o stand enviou. */ proposta: { codigo: string; /** Só num intervalo. */ precoDe: number | null; preco: number; validaAte: string } | null;
  /** A conversa com este stand, se já a houver. */ conversa: string | null;
}
/** O que o particular responde a um stand. "falar" não é aceitar o preço. */
export const RESPOSTAS_CLIENTE = ['falar', 'recusar', 'confirmar', 'ainda-nao'] as const;
export type RespostaCliente = (typeof RESPOSTAS_CLIENTE)[number];

export const COLUNAS_PEDIDOS = ['espera', 'avaliacao', 'proposta', 'conversa', 'terminados'] as const;
export type ColunaPedidos = (typeof COLUNAS_PEDIDOS)[number];
/** Um cartão do quadro do particular: um stand que está a tratar do pedido ou, sem nenhum, o próprio pedido. */
export interface CartaoPedido { id: string; solicitacao: Omit<Solicitacao, 'respostas'>; resposta: RespostaStand | null; /** Quando chegou a esta coluna. */ desde: string }
export interface QuadroPedidos { colunas: { id: ColunaPedidos; cartoes: CartaoPedido[] }[] }
export interface NovaSolicitacao { consulta: string; zonas: string[] | null }
/** O que o resultado de uma consulta precisa de saber. */
export interface OpcoesSolicitacao { /** Se se pode pedir propostas para esta consulta. */ pode: boolean; /** Só falta dizer que quer mesmo comprar ou vender, e quando. */ faltaIntencao: boolean; /** A zona da morada da pessoa. */ zona: string; /** As que se podem escolher. */ zonas: readonly string[]; /** O que a pessoa disse na consulta. */ prazo: Interesse['prazo']; /** A que ainda não foi encerrada. */ solicitacao: Solicitacao | null }

/** O que a loja responde sem aceitar. */
export const RESPOSTAS_ATENDIMENTO = ['enviada', 'ignorada'] as const;
/** "confirmar": o stand deu o negócio como feito, e falta o particular dizer que sim. */
export const FASES_ATENDIMENTO = ['aceite', 'avaliar', 'preparar', 'proposta', 'conversa', 'confirmar', 'feito', 'recusada', 'desistiu'] as const;
export type FaseAtendimento = (typeof FASES_ATENDIMENTO)[number];
export const ESTADOS_ATENDIMENTO = [...RESPOSTAS_ATENDIMENTO, ...FASES_ATENDIMENTO] as const;
export const GRUPOS_PEDIDOS = ['enviada', 'tratar', 'ignorada', 'concluida', 'encerrada'] as const;
export type GrupoPedidos = (typeof GRUPOS_PEDIDOS)[number];
export type EstadoAtendimento = (typeof ESTADOS_ATENDIMENTO)[number];
/** Há quantos dias a loja tem o pedido sem o atender. O nível dá a cor no mapa. */
export interface Espera { dias: number; nivel: 'recente' | 'atencao' | 'urgente' }
/** O mesmo pedido, visto por uma loja. Até o aceitar, só tem o primeiro nome e o ponto no mapa: nunca o apelido, o email nem a morada escrita. Depois de terminar, nem isso. */
export interface PedidoCliente {
  id: string; operacao: 'comprar' | 'vender'; carro: CarroPedido; prazo: Interesse['prazo']; criadaEm: string; estado: EstadoAtendimento; grupo: GrupoPedidos;
  /** Ainda se pode abrir. Dos outros, só se vê o que está aqui. */ aberto: boolean;
  /** O primeiro. Null nos que terminaram e nos de quem ainda não tinha autorizado mostrá-lo. */ nome: string | null;
  concelho: { codigo: string; nome: string; zona: string }; /** Longitude e latitude. Null: só se sabe o concelho. */ local: { ponto: [number, number]; precisao: Exclude<Precisao, 'concelho'> } | null;
  /** Quilómetros em linha reta até ao concelho da loja. */ distancia: number; /** Só enquanto a loja não o aceita. */ espera: Espera | null;
  /** Só depois de aceite. */ atendimento?: { /** Null se a pessoa já não estiver na loja. */ responsavel: { id: string; nome: string } | null; /** A consulta que a loja fez para responder. */ consulta: string | null; /** A conversa com o cliente, se quem pede estiver nela. */ conversa: string | null; desde: string };
}
/** Um pedido aberto por quem o pode tratar. O contacto só existe enquanto a loja trata dele. */
export type PedidoAberto = PedidoCliente & { contacto: { nome: string; email: string } | null; /** As que quem pede fez para este pedido, da mais recente para a mais antiga. */ simulacoes: SimulacaoPedido[] };
export interface SimulacaoPedido { id: string; numero: string; valor: number | null; feitaEm: string }
/** O que se vê no quadro do particular. O período conta desde o dia do pedido. */
export interface FiltroSolicitacoes { estado?: EstadoSolicitacao; operacao?: 'comprar' | 'vender'; /** A do pedido. */ dataMin?: string; dataMax?: string }
export interface FiltroQuadroPedidos { operacao?: 'comprar' | 'vender'; dias?: number }
/** As datas são as do pedido. Um veículo com um intervalo serve se se cruzar com o que se procura. */
export interface FiltroPedidos { estado: GrupoPedidos[]; dataMin?: string; dataMax?: string; anoMin?: number; anoMax?: number; kmMin?: number; kmMax?: number; operacao?: 'comprar' | 'vender'; prazo?: NonNullable<Interesse['prazo']>; marca?: string; /** Quilómetros, no máximo. */ distancia?: number; zona?: string; concelho?: string }
export interface MapaPedidos {
  /** Onde fica a loja. */ loja: { concelho: string; zona: string }; /** Os distritos que atende. */ distritos: string[]; /** Os que pode escolher. */ zonas: readonly string[];
  /** A partir de quantos dias muda a cor. */ espera: { atencao: number; urgente: number };
  total: number; concelhos: { codigo: string; pedidos: number }[]; /** Os mais recentes, um a um. */ pontos: PedidoCliente[];
  /** As marcas que há nos pedidos, para o filtro. */ marcas: string[];
}

/** Um stand que acabou de receber o pedido, e quem lá o trata. */
export interface StandAvisado { loja: string; contas: { id: string; email: boolean }[] }
