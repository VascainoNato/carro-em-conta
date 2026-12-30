export const TIPOS_LEMBRETE = ['iuc', 'inspecao', 'seguro'] as const;
export type TipoLembrete = (typeof TIPOS_LEMBRETE)[number];
/** O total que a pessoa paga de IUC num ano, com todos os carros. */
export const ESCALOES_IUC = ['ate-100', 'ate-500', 'mais-500', 'nao-sei'] as const;
export type EscalaoIuc = (typeof ESCALOES_IUC)[number];

/** O que a pessoa escolheu num carro. A null, não quer esse lembrete. */
export interface PedidoLembretes {
  iuc: EscalaoIuc | null;
  /** Basta uma das datas. "data" é a da próxima inspeção, e vale mais do que a conta feita com a da matrícula. */
  inspecao: { matricula: string | null; data: string | null } | null;
  /** O dia em que o seguro renova. */
  seguro: string | null;
}
export interface Prazo { tipo: TipoLembrete; dia: string }
export interface Lembretes extends PedidoLembretes { /** O próximo de cada um, por ordem. */ proximos: Prazo[]; /** Os que se podem escolher. */ tipos: TipoLembrete[] }
/** Um prazo que está perto, para o aviso. */
export interface CarroLembrado extends Prazo { id: string; carro: string }
