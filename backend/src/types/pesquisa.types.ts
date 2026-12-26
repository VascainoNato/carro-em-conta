import type { FiltroMercado } from './mercado.types.ts';

export interface ModeloCatalogo { marca: string; modelo: string; anuncios: number }
export interface Candidato extends ModeloCatalogo { parecenca: number }

/** O que se percebeu do texto, antes de procurar o modelo. */
export interface TextoLido {
  /** Formas possíveis de separar o modelo do ano: "peugeot 2008" tanto pode ser modelo como ano. */
  leituras: { texto: string; ano: number | null }[];
  kmMax: number | null; combustivel: string | null; caixa: string | null; versao: string | null;
}
export interface ResultadoPesquisa { filtro: FiltroMercado | null; anuncios: number }
