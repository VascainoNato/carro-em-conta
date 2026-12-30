import type { NovaConsulta } from '../types/consulta.types.ts';
import type { Db } from '../types/db.types.ts';

/** A nova fica no lugar da que este browser já tinha. */
export async function guardarPendente(db: Db, tokenHash: string, pedido: NovaConsulta, anteriorHash: string | null) {
  await db.query('with tirada as (delete from consulta_pendente where token_hash = $3) insert into consulta_pendente (token_hash, pedido) values ($1, $2::jsonb)', [tokenHash, JSON.stringify(pedido), anteriorHash]);
}
export async function lerPedidoPendente(db: Db, tokenHash: string, dias: number): Promise<NovaConsulta | null> {
  return (await db.query('select pedido from consulta_pendente where token_hash = $1 and criada_em > now() - make_interval(days => $2::int)', [tokenHash, dias])).rows[0]?.pedido ?? null;
}
export async function apagarPendente(db: Db, tokenHash: string) {
  await db.query('delete from consulta_pendente where token_hash = $1', [tokenHash]);
}
export async function apagarPendentesAntigas(db: Db, dias: number) {
  await db.query('delete from consulta_pendente where criada_em <= now() - make_interval(days => $1::int)', [dias]);
}
