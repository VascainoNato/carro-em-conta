import type { Db } from '../types/db.types.ts';
import type { LocalPostal, Ponto } from '../types/local.types.ts';
import type { MoradaPostal } from '../types/morada.types.ts';

export async function lerCodigoPostal(db: Db, codigo: string): Promise<MoradaPostal | undefined> {
  return (await db.query(`select p.codigo "codigoPostal", p.localidade, json_build_object('codigo', c.codigo, 'nome', c.nome, 'distrito', c.distrito) concelho, p.ruas
    from codigo_postal p join concelho c on c.codigo = p.concelho_codigo where p.codigo = $1`, [codigo])).rows[0];
}

export async function gravarCodigoPostal(db: Db, m: MoradaPostal) {
  await db.query('insert into codigo_postal (codigo, localidade, concelho_codigo, ruas) values ($1, $2, $3, $4::text[]) on conflict (codigo) do nothing',
    [m.codigoPostal, m.localidade, m.concelho.codigo, m.ruas]);
}

/** Null enquanto não se tiver perguntado à fonte. */
export async function lerLocalPostal(db: Db, codigo: string): Promise<LocalPostal | null> {
  const l = (await db.query('select latitude, longitude, centro_de, portas from codigo_postal where codigo = $1 and local_em is not null', [codigo])).rows[0];
  return l ? { centro: l.latitude === null ? null : [l.latitude, l.longitude], centroDe: l.centro_de, portas: l.portas } : null;
}
export async function gravarLocalPostal(db: Db, codigo: string, { centro, centroDe, portas }: LocalPostal) {
  await db.query('update codigo_postal set latitude = $2, longitude = $3, centro_de = $4, portas = $5::jsonb, local_em = now() where codigo = $1', [codigo, centro?.[0] ?? null, centro?.[1] ?? null, centroDe, JSON.stringify(portas)]);
}
export async function centroDoConcelho(db: Db, codigo: string): Promise<Ponto> {
  const l = (await db.query('select latitude, longitude from concelho where codigo = $1', [codigo])).rows[0];
  return [l.latitude, l.longitude];
}
