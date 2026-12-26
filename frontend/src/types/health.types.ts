export interface EstadoFonte { nome: string; autorizada: boolean; ultimaRecolha: string | null }

export type Ambiente = "real" | "qa";

export interface Health { api: "ok"; banco: "ok"; ambiente: Ambiente; fontes: EstadoFonte[] }

export type Situacao = "ok" | "falha" | "a-verificar";

/** O que o ecrã mostra, já com os textos prontos. */
export interface ItemEstado { id: string; nome: string; situacao: Situacao; texto: string }

export interface PainelEstado { ambiente: Ambiente | null; servicos: ItemEstado[]; fontes: ItemEstado[] }
