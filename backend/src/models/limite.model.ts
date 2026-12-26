import type { Db } from '../types/db.types.ts';

/** No máximo "quantos" pedidos em "segundos". */
export interface Limite { quantos: number; segundos: number }

/** Segundos até este email poder fazer outro pedido. 0 se já pode. */
export async function segundosDeEspera(db: Db, tabela: 'entrada' | 'recuperacao', email: string, limites: Limite[]): Promise<number> {
  // Com 5 por hora, só há lugar quando o 5.º mais recente fizer uma hora.
  return (await db.query(`with p as (select criada_em, row_number() over (order by criada_em desc) n from ${tabela} where email = $1)
    select greatest(0, max(ceil(extract(epoch from p.criada_em + make_interval(secs => l.segundos) - now()))))::int falta
    from p join unnest($2::int[], $3::int[]) l(n, segundos) on l.n = p.n`, [email, limites.map(l => l.quantos), limites.map(l => l.segundos)])).rows[0].falta;
}

/** Segundos que faltam da pausa deste email. 0 se não houver. */
export async function segundosDePausa(db: Db, email: string): Promise<number> {
  return (await db.query('select ceil(extract(epoch from ate - now()))::int falta from pausa where email = $1 and ate > now()', [email])).rows[0]?.falta ?? 0;
}

/**
 * Conta um código errado antes de o comparar, e começa a pausa ao chegar ao máximo. Se afinal estiver certo, usar devolverFalha.
 * A linha do email fica presa durante a conta: pedidos simultâneos passam um a um. undefined quando já está em pausa.
 */
export async function contarFalha(db: Db, email: string, r: { maximo: number; janelaMinutos: number; pausaMinutos: number }): Promise<{ parou: boolean } | undefined> {
  return (await db.query(`insert into pausa as p (email, falhas) values ($1, array[clock_timestamp()])
    on conflict (email) do update set (falhas, ate) = (
      select f, case when cardinality(f) >= $2::int then clock_timestamp() + make_interval(mins => $4::int) end
      from (select array(select t from unnest(p.falhas) t where p.ate is null and t > now() - make_interval(mins => $3::int) order by t) || clock_timestamp() f) x)
    where p.ate is null or p.ate <= now() returning ate is not null parou`, [email, r.maximo, r.janelaMinutos, r.pausaMinutos])).rows[0];
}

/** O código estava certo: tira a falha contada e a pausa que ela possa ter começado. */
export async function devolverFalha(db: Db, email: string) {
  await db.query('update pausa set falhas = falhas[1:cardinality(falhas) - 1], ate = null where email = $1', [email]);
}
