import type { Db } from '../types/db.types.ts';
import type { Colaborador, Convite, ConviteAberto } from '../types/loja.types.ts';

const data = (d: any) => new Date(d).toISOString();
const ABERTO = 'usado_em is null and cancelado_em is null';

/** O dono vem primeiro. */
export async function listarColaboradores(db: Db, lojaId: string): Promise<Colaborador[]> {
  return (await db.query(`select c.id, c.nome, c.email, c.tipo, c.suspensa_em, c.criada_em, (select count(*)::int from consulta q where q.loja_id = $1 and q.conta_id = c.id and q.cancelada_em is null) consultas
    from conta c where c.loja_id = $1 order by c.tipo <> 'lojista', c.suspensa_em is not null, unaccent(lower(c.nome)), c.id`, [lojaId])).rows
    .map((l: any) => ({ id: l.id, nome: l.nome, email: l.email, funcao: l.tipo, suspenso: l.suspensa_em !== null, desde: data(l.criada_em), consultas: l.consultas }));
}

export async function listarConvites(db: Db, lojaId: string): Promise<Convite[]> {
  return (await db.query(`select id, email, enviado_em, expira_em, expira_em <= now() expirado from convite where loja_id = $1 and ${ABERTO} order by enviado_em desc`, [lojaId])).rows
    .map((l: any) => ({ id: l.id, email: l.email, enviadoEm: data(l.enviado_em), expiraEm: data(l.expira_em), expirado: l.expirado }));
}

/** Quantas pessoas a loja tem, com os convites por aceitar, e quantos emails de convite enviou num dia. */
export async function contarEquipa(db: Db, lojaId: string): Promise<{ pessoas: number; hoje: number }> {
  return (await db.query(`select (select count(*)::int from conta where loja_id = $1) + (select count(*)::int from convite where loja_id = $1 and ${ABERTO}) pessoas,
    (select coalesce(sum(envios), 0)::int from convite where loja_id = $1 and enviado_em > now() - interval '1 day') hoje`, [lojaId])).rows[0];
}

/** Segundos até se poder reenviar o convite deste email. undefined se não houver nenhum por aceitar. */
export async function esperaDoConvite(db: Db, lojaId: string, email: string, segundos: number): Promise<number | undefined> {
  return (await db.query(`select greatest(0, ceil(extract(epoch from enviado_em - now()) + $3::int))::int falta from convite where loja_id = $1 and email = $2 and ${ABERTO}`, [lojaId, email, segundos])).rows[0]?.falta;
}

/** Convidar outra vez o mesmo email troca o token: só o último link serve. */
export async function gravarConvite(db: Db, c: { lojaId: string; email: string; tokenHash: string; dias: number }): Promise<Convite> {
  const l = (await db.query(`insert into convite (loja_id, email, token_hash, expira_em) values ($1, $2, $3, now() + make_interval(days => $4::int))
    on conflict (loja_id, email) where ${ABERTO} do update set token_hash = excluded.token_hash, expira_em = excluded.expira_em, enviado_em = now(), envios = convite.envios + 1
    returning id, email, enviado_em, expira_em`, [c.lojaId, c.email, c.tokenHash, c.dias])).rows[0];
  return { id: l.id, email: l.email, enviadoEm: data(l.enviado_em), expiraEm: data(l.expira_em), expirado: false };
}

export async function cancelarConvite(db: Db, lojaId: string, id: string): Promise<boolean> {
  return (await db.query(`update convite set cancelado_em = now() where loja_id = $1 and id = $2 and ${ABERTO} returning id`, [lojaId, id])).rows.length > 0;
}

export async function lerConvite(db: Db, tokenHash: string): Promise<(ConviteAberto & { id: string }) | undefined> {
  const l = (await db.query(`select i.id, i.email, i.expira_em, d.nome_stand loja, d.nome dono from convite i join loja l on l.id = i.loja_id join conta d on d.id = l.dono_id
    where i.token_hash = $1 and i.usado_em is null and i.cancelado_em is null and i.expira_em > now()`, [tokenHash])).rows[0];
  return l && { id: l.id, loja: l.loja, convidadoPor: l.dono, email: l.email, expiraEm: data(l.expira_em) };
}

/** Só mexe em vendedores desta loja, nunca no dono. Ao suspender, as sessões acabam na mesma instrução. */
export async function mudarAcesso(db: Db, lojaId: string, contaId: string, ativo: boolean): Promise<boolean> {
  return (await db.query(`with c as (update conta set suspensa_em = case when $3::boolean then null else coalesce(suspensa_em, now()) end where id = $2 and loja_id = $1 and tipo = 'vendedor' returning id),
    s as (delete from sessao where not $3::boolean and conta_id in (select id from c)) select id from c`, [lojaId, contaId, ativo])).rows.length > 0;
}

export async function vendedoresDa(db: Db, lojaId: string): Promise<string[]> {
  return (await db.query(`select id from conta where loja_id = $1 and tipo = 'vendedor'`, [lojaId])).rows.map((l: any) => l.id);
}

export async function criarLoja(db: Db, donoId: string) {
  await db.query('with l as (insert into loja (dono_id) values ($1) on conflict (dono_id) do update set dono_id = excluded.dono_id returning id) update conta set loja_id = (select id from l) where id = $1', [donoId]);
}
