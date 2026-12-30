import type { Prazo } from "./consulta.types";
import type { Tom } from "./ecra.types";
import type { Operacao } from "./simulacao.types";
import type { CarroPedido, FaseAtendimento } from "./solicitacao.types";

/** O pedido de um particular, visto por uma loja. Até o aceitar, só diz o primeiro nome e o ponto no mapa (ver backend/PARTICULARES.md). */
export type RespostaPedido = "enviada" | "ignorada";
export type EstadoPedido = RespostaPedido | FaseAtendimento;
/** As situações que se podem filtrar. */
export type GrupoPedidos = RespostaPedido | "tratar" | "concluida" | "encerrada";
/** Há quantos dias espera por esta loja. O nível dá a cor no mapa. */
export interface Espera { dias: number; nivel: "recente" | "atencao" | "urgente" }
export interface LocalPedido { /** Longitude e latitude. */ ponto: [number, number]; precisao: "porta" | "rua" | "postal" | "zona" }
export interface PedidoCliente {
  id: string; operacao: Operacao; carro: CarroPedido; prazo: Prazo | null; criadaEm: string; estado: EstadoPedido; grupo: GrupoPedidos; /** Dos que terminaram só se vê o que está aqui. */ aberto: boolean;
  /** O primeiro. Null nos que terminaram e nos de quem não autorizou mostrá-lo. */ nome: string | null; /** Null: só se sabe o concelho. */ local: LocalPedido | null; /** Só enquanto a loja não o aceita. */ espera: Espera | null;
  concelho: { codigo: string; nome: string; zona: string }; /** Quilómetros em linha reta até ao concelho da loja. */ distancia: number;
  /** Só depois de aceite. */ atendimento?: { responsavel: { id: string; nome: string } | null; /** A consulta que a loja fez para responder. */ consulta: string | null; /** A conversa com o cliente, para quem está nela. */ conversa: string | null; desde: string };
}
/** O contacto só existe enquanto a loja trata do pedido. */
export type PedidoAberto = PedidoCliente & { contacto: { nome: string; email: string } | null; /** As que quem pede fez para este pedido, as mais recentes primeiro. O cliente não sabe delas. */ simulacoes: SimulacaoPedido[] };
export interface SimulacaoPedido { id: string; numero: string; valor: number | null; feitaEm: string }
export interface AvisoPedidos { texto: string; /** O pedido que se acabou de tirar da lista. */ desfazer?: string }
/** O que a API filtra, como vai no endereço da página. O que falta não filtra. */
export interface FiltroPedidos {
  /** "enviada,tratar". Sem nada, são essas duas. */ estado?: string; operacao?: Operacao; prazo?: Prazo; marca?: string; distancia?: number;
  /** "2026-12-27". */ dataMin?: string; dataMax?: string; anoMin?: number; anoMax?: number; kmMin?: number; kmMax?: number;
}
export interface MapaPedidos {
  loja: { concelho: string; zona: string }; /** Os distritos que atende, e os que pode escolher. */ distritos: string[]; zonas: string[];
  /** A partir de quantos dias muda a cor. */ espera: { atencao: number; urgente: number };
  total: number; concelhos: { codigo: string; pedidos: number }[]; /** Os mais recentes, um a um. */ pontos: PedidoCliente[]; marcas: string[];
}

/** O que o mapa mostra. "perto" aproxima-se do concelho, sem esconder os vizinhos. */
export interface LugarMapa { zona: string | null; concelho: string | null; perto: string | null }
export interface VistaPedido {
  id: string; marca: string; nome: string; quer: string; etiquetas: string[]; onde: string; distancia: string; quando: string; ignorado: boolean; /** Ainda se pode abrir. */ aberto: boolean; /** O primeiro nome do cliente. */ cliente: string | null; /** O ponto no mapa não é o da morada: porquê. */ aproximado: string | null; situacao: { nome: string; tom: Tom | null }; /** O cliente ainda não escolheu o modelo. */ semModelo: boolean;
  /** Só depois de aceite. */ responsavel: string | null;
}
