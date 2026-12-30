import type { Consulta } from './consulta.types.ts';
import type { Db } from './db.types.ts';

/** O que se deixa para fazer à parte. Vem de fora, para os testes não precisarem da fila. */
export interface Fila {
  /** Liga-se à fila e devolve o pedido do PDF. Chamar antes de abrir a transação: ligar precisa de outra ligação ao banco. */
  abrir(): Promise<PedirPdf>;
  /** O mesmo, para os avisos que seguem por email. */
  abrirAvisos(): Promise<PedirAviso>;
  /** E para os emails que saem da loja. */
  abrirEmails(): Promise<PedirEmail>;
}
/** "db" é a transação que grava a consulta: se uma falhar, a outra também não fica. */
export type PedirPdf = (db: Db, c: Pick<Consulta, 'id' | 'tipo'>) => Promise<void>;
/** "semPressa" é para o que segue a muita gente de uma vez: os outros emails passam à frente. */
export type PedirAviso = (db: Db, notificacao: number, semPressa?: boolean) => Promise<void>;
/** Só o id: os dados da pessoa e a sessão dela nunca ficam escritos na fila. */
export interface PedidoPdf { consulta: string }
export interface PedidoAviso { notificacao: number }
export type PedidoEmail =
  | { tipo: 'proposta'; id: string }
  /** Um aviso do mercado acabado de criar. */
  | { tipo: 'aviso-criado'; id: string }
  /** Um carro acabado de pôr na garagem. A de uma loja é de todos: "conta" é quem o juntou. */
  | { tipo: 'na-garagem'; id: string; conta: string };
export type PedirEmail = (db: Db, pedido: PedidoEmail) => Promise<void>;
