import { saltar } from '../hooks/pagina.hook.ts';
import type { Db } from '../types/db.types.ts';
import type { Fatia } from '../types/pagina.types.ts';
import type { LinkPartilhado } from '../types/partilha.types.ts';

export async function inserirPartilha(db: Db, contaId: string, codigoHash: string, titulo: string, dias: number, consulta: string | null) {
  await db.query('insert into partilha (conta_id, codigo_hash, titulo, expira_em, consulta_id) values ($1, $2, $3, now() + make_interval(days => $4::int), $5::uuid) on conflict (codigo_hash) do nothing', [contaId, codigoHash, titulo, dias, consulta]);
}

const tratar = (l: any): LinkPartilhado => ({ id: l.id, titulo: l.titulo, criadaEm: new Date(l.criada_em).toISOString(), expiraEm: new Date(l.expira_em).toISOString() });
/** Os de uma consulta cancelada não vêm: voltam com ela. */
export async function listarPartilhas(db: Db, contaId: string, f: Fatia): Promise<{ links: LinkPartilhado[]; total: number }> {
  const de = 'from partilha p left join consulta c on c.id = p.consulta_id where p.conta_id = $1 and p.expira_em > now() and c.cancelada_em is null';
  const [linhas, n] = await Promise.all([
    db.query(`select p.id, p.titulo, p.criada_em, p.expira_em ${de} order by p.criada_em desc, p.id limit $2 offset $3`, [contaId, f.porPagina, saltar(f)]),
    db.query(`select count(*)::int n ${de}`, [contaId]),
  ]);
  return { total: n.rows[0].n, links: linhas.rows.map(tratar) };
}
/** Todos os desta consulta, também os que um colega criou depois de a receber. */
export async function listarPartilhasDe(db: Db, consultaId: string): Promise<LinkPartilhado[]> {
  return (await db.query('select id, titulo, criada_em, expira_em from partilha where consulta_id = $1 and expira_em > now() order by criada_em desc', [consultaId])).rows.map(tratar);
}

/** Só apaga se for desta conta, ou de uma consulta dela. */
export async function apagarPartilha(db: Db, contaId: string, id: string) {
  await db.query('delete from partilha where id = $2 and (conta_id = $1 or consulta_id in (select id from consulta where conta_id = $1))', [contaId, id]);
}

/** Os que ainda estão no prazo. Verdadeiro: a consulta está cancelada. */
export async function estadoDosHashes(db: Db, hashes: string[]): Promise<Map<string, boolean>> {
  return new Map((await db.query(`select p.codigo_hash, c.cancelada_em is not null suspenso from partilha p left join consulta c on c.id = p.consulta_id
    where p.codigo_hash = any($1::text[]) and p.expira_em > now()`, [hashes])).rows.map((l: any) => [l.codigo_hash, l.suspenso]));
}
