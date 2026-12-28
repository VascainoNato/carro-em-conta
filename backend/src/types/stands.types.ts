export const PARTILHAS = ['perguntar', 'sempre', 'nunca'] as const;
/** Se um particular quer partilhar as consultas com stands da zona. */
export type PartilhaStands = (typeof PARTILHAS)[number];
/** Null quando não se aplica a esta conta. */
export interface Preferencias { stands: PartilhaStands | null; /** Receber o resumo semanal. */ resumo: boolean | null }

/** O que o particular vê de cada loja, antes e depois de enviar. */
export interface StandDaZona { id: string; nome: string; concelho: string; distanciaKm: number; enviadoEm: string | null }
export interface StandsDaZona { preferencia: PartilhaStands; stands: StandDaZona[] }
/** O carro do pedido, com os limites já calculados. */
export interface CarroProcurado { marca: string; modelo: string; anoMin: number | null; anoMax: number | null; kmMin: number | null; kmMax: number | null }
export interface StandCandidato extends StandDaZona { dono: string; /** O carro da garagem da loja mais parecido. */ semelhante: string | null }
