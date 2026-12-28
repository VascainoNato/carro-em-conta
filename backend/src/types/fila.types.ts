import type { Consulta } from './consulta.types.ts';
import type { Db } from './db.types.ts';

/** O que se deixa para fazer à parte. Vem de fora, para os testes não precisarem da fila. */
export interface Fila {
  /** Liga-se à fila e devolve o pedido do PDF. Chamar antes de abrir a transação: ligar precisa de outra ligação ao banco. */
  abrir(): Promise<PedirPdf>;
}
/** "db" é a transação que grava a consulta: se uma falhar, a outra também não fica. */
export type PedirPdf = (db: Db, c: Pick<Consulta, 'id' | 'tipo'>) => Promise<void>;
/** Só o id: os dados da pessoa e a sessão dela nunca ficam escritos na fila. */
export interface PedidoPdf { consulta: string }
