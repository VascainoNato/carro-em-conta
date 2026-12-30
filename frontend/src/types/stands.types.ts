/** Se um particular quer poder pedir propostas a stands (ver backend/PARTICULARES.md). */
export type PartilhaStands = "perguntar" | "nunca";
/** Null quando a opção não se aplica a esta conta. */
export interface Preferencias { stands: PartilhaStands | null; /** Receber o resumo semanal da loja. */ resumo: boolean | null; /** Receber por email os pedidos dos particulares. */ pedidos: boolean | null }
