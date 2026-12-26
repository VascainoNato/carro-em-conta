import type { Ambiente } from '../config/ambiente.ts';

export interface FonteBruta { nome: string; autorizada: boolean; ultima_recolha: string | null }

export interface EstadoFonte { nome: string; autorizada: boolean; ultimaRecolha: string | null }

export interface Health { api: 'ok'; banco: 'ok'; ambiente: Ambiente; fontes: EstadoFonte[] }
