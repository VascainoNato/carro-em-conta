import pg from 'pg';
import type { Db } from '../types/db.types.ts';

export function criarPool(url: string) {
  const pool = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 3000 });
  // Sem isto, uma ligação parada que caia deita o processo abaixo.
  pool.on('error', e => console.error('Ligação ao banco perdida:', e.message));
  return pool;
}

/** O PGlite dos testes tem a sua própria transação. */
type ComTransacao = Db & { transaction<T>(fazer: (t: Db) => Promise<T>): Promise<T> };

/** Tudo ou nada. O que se fizer cá dentro tem de usar o banco que recebe, e não o de fora. */
export async function emTransacao<T>(db: Db, fazer: (t: Db) => Promise<T>): Promise<T> {
  if ('transaction' in db) return (db as ComTransacao).transaction(fazer);
  if (!(db instanceof pg.Pool)) throw new Error('Este banco não permite transações.');
  const c = await db.connect();
  let avaria: Error | undefined;
  try {
    await c.query('begin');
    const r = await fazer(c);
    await c.query('commit');
    return r;
  } catch (e) {
    // Sem o rollback, a ligação não pode voltar a ser usada.
    await c.query('rollback').catch(x => { avaria = x; });
    throw e;
  } finally { c.release(avaria); }
}
