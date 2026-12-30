/** Latitude e longitude. */
export type Ponto = [number, number];
/** Do mais certo para o mais largo. Em "zona" é o centro dos 4 primeiros dígitos do código postal; em "concelho" não há ponto. */
export const PRECISOES = ['porta', 'rua', 'postal', 'zona', 'concelho'] as const;
export type Precisao = (typeof PRECISOES)[number];
export interface Porta { rua: string; numero: string; ponto: Ponto }
/** O que se sabe de um código postal. */
export interface LocalPostal { centro: Ponto | null; centroDe: 'postal' | 'zona' | null; portas: Porta[] }
export type Local = { precisao: 'concelho'; ponto: null } | { precisao: Exclude<Precisao, 'concelho'>; ponto: Ponto };
