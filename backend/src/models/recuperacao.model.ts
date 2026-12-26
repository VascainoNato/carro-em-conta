import type { Db } from '../types/db.types.ts';

/** undefined quando já houve um pedido para este email no último minuto, ou "maximo" no último dia. */
export async function inserirRecuperacao(db: Db, email: string, maximo: number): Promise<string | undefined> {
  return (await db.query(`insert into recuperacao (email, minuto)
    select $1, floor(extract(epoch from now()) / 60)
    where (select count(*) from recuperacao where email = $1 and criada_em > now() - interval '1 day') < $2::int
    on conflict (email, minuto) do nothing returning id`, [email, maximo])).rows[0]?.id;
}

export async function apagarRecuperacao(db: Db, id: string) {
  await db.query('delete from recuperacao where id = $1', [id]);
}
