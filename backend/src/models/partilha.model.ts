import type { Db } from '../types/db.types.ts';
import type { LinkPartilhado } from '../types/partilha.types.ts';

export async function inserirPartilha(db: Db, contaId: string, codigoHash: string, titulo: string, dias: number) {
  await db.query('insert into partilha (conta_id, codigo_hash, titulo, expira_em) values ($1, $2, $3, now() + make_interval(days => $4::int)) on conflict (codigo_hash) do nothing', [contaId, codigoHash, titulo, dias]);
}

export async function listarPartilhas(db: Db, contaId: string): Promise<LinkPartilhado[]> {
  return (await db.query('select id, titulo, criada_em, expira_em from partilha where conta_id = $1 and expira_em > now() order by criada_em desc', [contaId])).rows
    .map((l: any) => ({ id: l.id, titulo: l.titulo, criadaEm: new Date(l.criada_em).toISOString(), expiraEm: new Date(l.expira_em).toISOString() }));
}

/** Só apaga se for desta conta. */
export async function apagarPartilha(db: Db, contaId: string, id: string) {
  await db.query('delete from partilha where conta_id = $1 and id = $2', [contaId, id]);
}

export async function hashesAtivos(db: Db, hashes: string[]): Promise<Set<string>> {
  return new Set((await db.query('select codigo_hash from partilha where codigo_hash = any($1::text[]) and expira_em > now()', [hashes])).rows.map((l: any) => l.codigo_hash));
}
