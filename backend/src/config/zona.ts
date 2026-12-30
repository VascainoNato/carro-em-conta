import { DISTRITOS } from './distritos.ts';

/** O Continente são todos os distritos menos as ilhas, sem os anúncios que não dizem onde estão. Esses só entram em Portugal inteiro. */
export const CONTINENTE = 'Continente', PORTUGAL = 'Portugal inteiro', ILHAS = ['Madeira', 'Açores'];
export const ZONAS = [PORTUGAL, CONTINENTE, ...ILHAS, ...DISTRITOS];
export const JANELAS = [30, 90] as const;
/** Dias de recolha antes de se dizer quanto tempo os carros ficam à venda. */
export const DIAS_PARA_SAIDAS = 30;
/** Linhas em cada lista do ecrã Mercado. */
export const LINHAS_POR_LISTA = 8;
/** "Menos anunciados" e o preço de cada linha: com menos do que isto não se dá um preço. */
export const MINIMO_NA_ZONA = 3;
/** Anúncios à venda para se dizer há quanto tempo lá estão, em regra. */
export const MINIMO_PARADOS = 10;
export const AVISOS_POR_CONTA = 20;
/** O que se vê ao abrir um aviso: os anúncios que apareceram nestes dias. */
export const DIAS_DO_AVISO = 7, ANUNCIOS_DO_AVISO = 20;
/** Dias que se mostram na evolução de um aviso. */
export const DIAS_DO_HISTORICO = 90;
/** Carros escritos em cada parte do resumo semanal. */
export const LINHAS_DO_RESUMO = 3;
