export interface Relatorio { nome: string; titulo: string; carro: string; dados: Buffer }
/** Quem desenha o PDF. Vem de fora, para os testes não precisarem do site. */
export interface Relatorios {
  /** "token" é o da sessão de quem fez a consulta. Null se a consulta ou a sessão já não existirem. */
  criar(consultaId: string, token: string, /** Falso: só o preço do mercado, sem as contas do lucro. */ comContas?: boolean): Promise<Relatorio | null>;
}
