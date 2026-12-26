import type { Db } from '../types/db.types.ts';

export interface Fonte { id: number; nome: string; autorizada: boolean; autorizacao_ref: string | null }

/** Sem referência, a fonte fica registada mas bloqueada. */
export async function inserirFonte(db: Db, nome: string, ref: string | null) {
  await db.query(`insert into fonte (nome, autorizada, autorizacao_ref) values ($1, $2::text is not null, $2::text) on conflict (nome) do nothing`, [nome, ref]);
}

/** Devolve false se a fonte não existir. */
export async function autorizarFonte(db: Db, nome: string, ref: string): Promise<boolean> {
  const r = await db.query('update fonte set autorizada = true, autorizacao_ref = $2 where nome = $1 returning id', [nome, ref]);
  return r.rows.length > 0;
}

export async function procurarFonte(db: Db, nome: string): Promise<Fonte | undefined> {
  return (await db.query('select id, nome, autorizada, autorizacao_ref from fonte where nome = $1', [nome])).rows[0];
}
