export interface Relatorio { nome: string; titulo: string; carro: string; dados: Buffer }
/** A sessão de quem está a pedir ou, na fila, um bilhete que só abre esta consulta. */
export type QuemPede = { sessao: string } | { bilhete: string };
/** Quem desenha o PDF. Vem de fora, para os testes não precisarem do site. */
export interface Relatorios {
  /** Null se a consulta já não existir ou se quem a pede já não a puder abrir. */
  criar(consultaId: string, quem: QuemPede, /** Falso: só o preço do mercado, sem as contas do lucro. */ comContas?: boolean): Promise<Relatorio | null>;
  /** O PDF de uma proposta. Null se já não abrir. */
  proposta(codigo: string): Promise<Relatorio | null>;
}
