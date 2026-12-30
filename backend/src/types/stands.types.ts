/** Se um particular quer poder pedir propostas a stands. No banco ainda pode haver "sempre", de quando os pedidos seguiam sozinhos: vale "perguntar". */
export const PARTILHAS = ['perguntar', 'nunca'] as const;
export type PartilhaStands = (typeof PARTILHAS)[number];
/** Null quando não se aplica a esta conta. */
export interface Preferencias { stands: PartilhaStands | null; /** Receber o resumo semanal. */ resumo: boolean | null; /** Receber por email os pedidos dos particulares. */ pedidos: boolean | null }
