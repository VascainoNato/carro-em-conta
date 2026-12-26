import type { AnuncioLido } from './anuncio.types.ts';

export interface FonteWeb {
  nome: string;
  /** null enquanto não houver documento assinado: a fonte fica bloqueada. */
  autorizacaoRef: string | null;
  /** Uma ou mais listagens, com {pagina} no sítio do número. */
  listagens: string[];
  /** Tem de apanhar o ID do anúncio no grupo 1. */
  linkAnuncio: RegExp;
  maxPaginas: number;
  /** O site corta os resultados em maxPaginas: chegar ao limite significa que faltam anúncios. */
  limiteDoSite?: boolean;
  pausaMs: number;
}

export interface Resultado {
  anuncios: AnuncioLido[]; completa: boolean; nota: string | null;
  /** Quantos a fonte entregou, antes de tirar os que não servem. Sem isto, conta os anúncios. */
  lidos?: number;
}

export type EstadoExecucao = 'completa' | 'parcial' | 'falhou';

export interface ResumoRecolha {
  fonte: string; total: number; guardados: number; novos: number; precosAlterados: number;
  encerrados: number; completa: boolean; nota: string | null;
}
