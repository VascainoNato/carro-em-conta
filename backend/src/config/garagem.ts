import { MINIMO_ANUNCIOS } from './regras.ts';
/** Os dias em que se avisa que um carro da loja continua por vender. */
export const MARCOS = [30, 60, 90] as const;
/** Dias entre medições do valor de cada carro, haja ou não aviso. É o que faz a linha da evolução. */
export const DIAS_ENTRE_VALORES = 7;
export const CARROS_POR_CONTA = 10, CARROS_POR_LOJA = 500;
/** Carros escritos num aviso. Dos outros diz-se quantos são. */
export const CARROS_NO_AVISO = 5;
/** Pontos da evolução que se mostram: um ano, com um valor por semana. */
export const VALORES_NO_GRAFICO = 53;

/** "Avisar de subidas e descidas": o que tem de mudar, em percentagem, dentro destes dias. Com menos anúncios do que o mínimo, a percentagem não diz nada. */
export const TENDENCIA = { dias: 30, preco: 5, anuncios: 20, minimo: MINIMO_ANUNCIOS } as const;

/** Tem de caber no limite da Vercel, que recusa pedidos acima de 4,5 MB. */
export const STOCK_MAXIMO = 4 * 1024 * 1024;
export const STOCK_POR_DIA = 5, STOCK_NA_LISTA = 10;
