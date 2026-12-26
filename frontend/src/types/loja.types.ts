import type { Consulta } from "./consulta.types";
import type { MoradaEntrada, TipoConta } from "./conta.types";

export interface Colaborador { id: string; nome: string; email: string; funcao: TipoConta; suspenso: boolean; desde: string; consultas: number }
export interface Convite { id: string; email: string; enviadoEm: string; expiraEm: string; expirado: boolean }
export interface Equipa { colaboradores: Colaborador[]; convites: Convite[] }
/** O que se mostra a quem abre o link do convite. */
export interface ConviteAberto { loja: string; convidadoPor: string; email: string; expiraEm: string }
/** O email não vai: é o do convite. */
export interface AceitarConvite { token: string; nome: string; senha: string; morada: MoradaEntrada; aceitaTermos: true }
export type ConsultaLoja = Consulta & { autor: { id: string; nome: string } };
export interface PaginaConsultasLoja { consultas: ConsultaLoja[]; total: number; pagina: number; paginas: number }
