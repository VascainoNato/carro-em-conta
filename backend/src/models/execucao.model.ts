import type { EstadoExecucao } from '../types/coletor.types.ts';
import type { Db } from '../types/db.types.ts';

export async function totalUltimaCompleta(db: Db, fonteId: number): Promise<number> {
  const r = await db.query(`select total from execucao where fonte_id = $1 and estado = 'completa' order by id desc limit 1`, [fonteId]);
  return r.rows[0]?.total ?? 0;
}

export async function inserirExecucao(db: Db, e: { fonteId: number; data: string; estado: EstadoExecucao; total: number; nota: string | null }): Promise<number> {
  const r = await db.query(`insert into execucao (fonte_id, data, estado, total, nota, fim) values ($1, $2, $3, $4, $5, now()) returning id`,
    [e.fonteId, e.data, e.estado, e.total, e.nota]);
  return r.rows[0].id;
}

/** Das fontes indicadas, as autorizadas que ainda não têm recolha nesse dia. */
export async function fontesPorRecolher(db: Db, nomes: string[], data: string): Promise<string[]> {
  const r = await db.query(`select f.nome from fonte f where f.nome = any($1::text[]) and f.autorizada
    and not exists (select 1 from execucao e where e.fonte_id = f.id and e.data = $2::date and e.estado <> 'falhou')`, [nomes, data]);
  return r.rows.map(x => x.nome);
}

/** Data e total da última recolha com dados de cada fonte. */
export async function ultimasRecolhas(db: Db, nomes: string[]): Promise<Map<string, { data: string; total: number }>> {
  const r = await db.query(`select distinct on (f.id) f.nome, e.data::text, e.total from fonte f join execucao e on e.fonte_id = f.id
    where f.nome = any($1::text[]) and e.estado <> 'falhou' order by f.id, e.id desc`, [nomes]);
  return new Map(r.rows.map(x => [x.nome, x]));
}

/** Pedidos gastos hoje e no mês, a 100 anúncios por pedido. */
export async function pedidosGastos(db: Db, prefixo: string, data: string): Promise<{ hoje: number; mes: number }> {
  return (await db.query(`select coalesce(sum(n) filter (where data = $2::date), 0)::int hoje, coalesce(sum(n), 0)::int mes from (
    select e.data, ceil(e.total / 100.0) n from execucao e join fonte f on f.id = e.fonte_id
    where starts_with(f.nome, $1) and date_trunc('month', e.data) = date_trunc('month', $2::date) and e.data <= $2::date) x`, [prefixo, data])).rows[0];
}
