/** Se as consultas de um particular podem seguir para stands da zona (ver backend/CONTA.md). */
export type PartilhaStands = "perguntar" | "sempre" | "nunca";
/** Null quando a opção não se aplica a esta conta. */
export interface Preferencias { stands: PartilhaStands | null; /** Receber o resumo semanal da loja. */ resumo: boolean | null }
export interface StandDaZona { id: string; nome: string; concelho: string; distanciaKm: number; enviadoEm: string | null }
export interface StandsDaZona { preferencia: PartilhaStands; stands: StandDaZona[] }
