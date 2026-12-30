/** O contrato está em backend/src/types/lembrete.types.ts. */
export type TipoLembrete = "iuc" | "inspecao" | "seguro";
/** O total que a pessoa paga de IUC num ano, com todos os carros. */
export type EscalaoIuc = "ate-100" | "ate-500" | "mais-500" | "nao-sei";
/** A null, não se quer esse lembrete. Na inspeção, basta uma das datas. */
export interface PedidoLembretes { iuc: EscalaoIuc | null; inspecao: { matricula: string | null; /** A da próxima, se a pessoa a corrigiu. */ data: string | null } | null; /** O dia em que renova. */ seguro: string | null }
export interface Prazo { tipo: TipoLembrete; dia: string }
export interface Lembretes extends PedidoLembretes { /** O próximo de cada um, por ordem. */ proximos: Prazo[]; /** Os que se podem escolher. */ tipos: TipoLembrete[] }
