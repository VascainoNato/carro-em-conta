import type { Prazo } from "./consulta.types";
import type { FuncaoEquipa } from "./conta.types";
import type { TipoLembrete } from "./lembrete.types";
import type { EstadoNoQuadro, Ponto } from "./processo.types";
import type { FaseAtendimento, RespostaCliente } from "./solicitacao.types";
import type { Operacao } from "./simulacao.types";
import type { EstadoStock } from "./garagem.types";

/** O que cada aviso traz, conforme o assunto (ver backend/CONTA.md). */
export interface AvisoConsulta { consulta: string; numero: string; carro: string; caminho: string; mensagem: string | null }
export interface Mudanca { antes: number; agora: number }
export type AssuntoAviso =
  | { tipo: "convite-aceite"; dados: { funcao: FuncaoEquipa } } | { tipo: "funcao"; dados: { funcao: FuncaoEquipa } }
  | { tipo: "avaliacao-pedida"; dados: AvisoConsulta } | { tipo: "avaliacao-decidida"; dados: AvisoConsulta & { decisao: "aprovada" | "alteracoes" | "recusada"; /** O que o gerente quer alterar. */ pontos?: Ponto[] } } | { tipo: "alteracoes-aceites"; dados: AvisoConsulta }
  | { tipo: "processo-mudou"; dados: AvisoConsulta & { estado: EstadoNoQuadro; /** O nome da coluna nesse dia. */ passo: string | null } }
  | { tipo: "mensagem"; dados: { conversa: string; onde: "geral" | "grupo" | "direta" | "cliente"; /** O do grupo ou, numa conversa com um cliente, o do outro lado. */ nome: string | null; total: number } }
  | { tipo: "garagem-valor"; dados: { total: number; carros: { id: string; carro: string; mercado: number | null; /** O valor do aviso anterior. */ antes: number | null }[] } }
  | { tipo: "garagem-parado"; dados: { total: number; carros: { id: string; carro: string; dias: number; mercado: number | null; precoComLucro: number | null }[] } }
  | { tipo: "garagem-tendencia"; dados: { total: number; carros: { id: string; carro: string; /** Só vem o que mudou o suficiente. */ mercado: Mudanca | null; anuncios: Mudanca | null }[] } }
  | { tipo: "garagem-lembrete"; dados: { /** Conta prazos, e não carros. */ total: number; carros: { id: string; carro: string; tipo: TipoLembrete; dia: string }[] } }
  | { tipo: "stock-estado"; dados: { ficheiro: string; estado: Exclude<EstadoStock, "recebido"> } }
  | { tipo: "mercado-aviso"; dados: { aviso: string; carro: string; zona: string; total: number; precoDe: number; precoAte: number } }
  | { tipo: "resumo-semanal"; dados: { zona: string; parados: { total: number; carros: { id: string; carro: string; dias: number }[] }; acima: { total: number; carros: { id: string; carro: string; anunciado: number; mercado: number }[] }; depressa: { carro: string; dias: number; saidas: number }[] } }
  | { tipo: "solicitacao-nova"; dados: { /** O primeiro. Os avisos antigos não o têm. */ nome?: string; solicitacao: string; carro: string; marca: string; operacao: Operacao; concelho: string; prazo: Prazo | null } } | { tipo: "solicitacao-pergunta"; dados: { solicitacao: string; carro: string; operacao: Operacao; dias: number } }
  | { tipo: "solicitacao-enviada"; dados: { solicitacao: string; carro: string; operacao: Operacao; stands: number; zonas: string[] | null } }
  | { tipo: "solicitacao-fase"; dados: { solicitacao: string; carro: string; operacao: Operacao; fase: FaseAtendimento; /** O da proposta. */ codigo?: string } }
  | { tipo: "pedido-resposta"; dados: { solicitacao: string; carro: string; operacao: Operacao; resposta: RespostaCliente; conversa: string | null } }
  | { tipo: "pedido-atribuido"; dados: { solicitacao: string; carro: string; marca: string; operacao: Operacao; concelho: string; prazo: Prazo | null } } | { tipo: "pedido-encerrado"; dados: { solicitacao: string; carro: string; operacao: Operacao } }
  /** De antes das solicitações: já não se criam. */
  | { tipo: "pedido-cliente"; dados: { carro: string; operacao: "comprar" | "vender"; concelho: string; /** O email da pessoa. */ contacto: string; /** O carro da garagem da loja mais parecido. */ semelhante: string | null } };
export type TipoAviso = AssuntoAviso["tipo"];
export type Notificacao = AssuntoAviso & { id: number; pessoa: string | null; loja: string | null; criadaEm: string; lida: boolean };
export interface Sino { avisos: Notificacao[]; porLer: number }
/** Cada um tem a sua forma e a sua cor, como na estrada: algo a fazer, bom, atenção, recusado e informação. */
export type Sinal = "obrigacao" | "livre" | "perigo" | "proibicao" | "informacao";
export interface VistaAviso { id: number; tipo: TipoAviso; sinal: Sinal; titulo: string; texto: string; quando: string; href: string; porLer: boolean }
