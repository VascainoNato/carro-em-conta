import type { Db } from '../types/db.types.ts';
import type { MoradaPostal } from '../types/morada.types.ts';

export async function lerCodigoPostal(db: Db, codigo: string): Promise<MoradaPostal | undefined> {
  return (await db.query(`select p.codigo "codigoPostal", p.localidade, json_build_object('codigo', c.codigo, 'nome', c.nome, 'distrito', c.distrito) concelho, p.ruas
    from codigo_postal p join concelho c on c.codigo = p.concelho_codigo where p.codigo = $1`, [codigo])).rows[0];
}

export async function gravarCodigoPostal(db: Db, m: MoradaPostal) {
  await db.query('insert into codigo_postal (codigo, localidade, concelho_codigo, ruas) values ($1, $2, $3, $4::text[]) on conflict (codigo) do nothing',
    [m.codigoPostal, m.localidade, m.concelho.codigo, m.ruas]);
}
