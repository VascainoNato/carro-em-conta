import type { Precisao } from '../types/local.types.ts';

/** Até onde vai o ponto que os stands veem no mapa. Para o tornar mais largo, basta mudar aqui: vale para os pedidos novos. */
export const PRECISAO_NO_MAPA: Precisao = 'porta';
/** Quilómetros. Um ponto mais longe do centro do concelho do que isto é um engano da fonte. */
export const LONGE_DO_CONCELHO = 60;
/** Portas que se guardam de cada código postal. */
export const PORTAS_POR_CODIGO = 500;
