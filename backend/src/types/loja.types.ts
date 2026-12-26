import type { Consulta } from './consulta.types.ts';
import type { TipoConta } from './conta.types.ts';

export interface Colaborador { id: string; nome: string; email: string; funcao: TipoConta; suspenso: boolean; desde: string; /** Quantas fez na loja. */ consultas: number }
export interface Convite { id: string; email: string; enviadoEm: string; expiraEm: string; expirado: boolean }
export interface Equipa { colaboradores: Colaborador[]; /** Os que ainda ninguém aceitou. */ convites: Convite[] }
/** O que se mostra a quem abre o link do convite. */
export interface ConviteAberto { loja: string; convidadoPor: string; email: string; expiraEm: string }
export type ConsultaLoja = Consulta & { autor: { id: string; nome: string } };
