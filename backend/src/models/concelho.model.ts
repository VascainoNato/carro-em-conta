import type { Concelho } from '../types/conta.types.ts';
import type { DistanciaDistrito } from '../types/mercado.types.ts';
import type { Db } from '../types/db.types.ts';

export async function gravarConcelhos(db: Db, linhas: (Concelho & { zona: string; latitude: number; longitude: number })[]) {
  await db.query(`insert into concelho (codigo, nome, distrito, zona, latitude, longitude)
    select codigo, nome, distrito, zona, latitude, longitude from jsonb_to_recordset($1::jsonb) as x(codigo text, nome text, distrito text, zona text, latitude float8, longitude float8)
    on conflict (codigo) do update set nome = excluded.nome, distrito = excluded.distrito, zona = excluded.zona, latitude = excluded.latitude, longitude = excluded.longitude`, [JSON.stringify(linhas)]);
}

export async function listarConcelhos(db: Db): Promise<Concelho[]> {
  return (await db.query('select codigo, nome, distrito from concelho order by unaccent(nome), codigo')).rows;
}

export async function existeConcelho(db: Db, codigo: string): Promise<boolean> {
  return (await db.query('select 1 from concelho where codigo = $1', [codigo])).rows.length > 0;
}

/** Distância em linha reta do concelho ao centro de cada distrito. O próprio distrito vem primeiro, com 0. Vazio se o concelho não existir. */
export async function distanciasPorDistrito(db: Db, codigo: string): Promise<DistanciaDistrito[]> {
  return (await db.query(`with d as (select zona, avg(latitude) lat, avg(longitude) lon from concelho where zona is not null group by zona)
    select d.zona distrito, case when d.zona = c.zona then 0 else round(12742 * asin(sqrt(
      sin(radians(d.lat - c.latitude) / 2) ^ 2 + cos(radians(c.latitude)) * cos(radians(d.lat)) * sin(radians(d.lon - c.longitude) / 2) ^ 2)))::int end km
    from concelho c cross join d where c.codigo = $1 order by d.zona <> c.zona, km`, [codigo])).rows;
}
