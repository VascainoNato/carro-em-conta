import type { MoradaEntrada, MudancaTipo, NovaConta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';

export async function contaPorEmail(db: Db, email: string): Promise<string | undefined> {
  return (await db.query('select id from conta where email = $1', [email])).rows[0]?.id;
}

export async function nifEmUso(db: Db, nif: string): Promise<boolean> {
  return (await db.query('select 1 from conta where nif = $1', [nif])).rows.length > 0;
}

export async function contaPorId(db: Db, id: string): Promise<any | undefined> {
  return (await db.query('select c.*, m.nome concelho, m.distrito from conta c join concelho m on m.codigo = c.concelho_codigo where c.id = $1', [id])).rows[0];
}

/** Se o email já tiver conta, não muda nada e não devolve id. */
export async function inserirConta(db: Db, email: string, d: NovaConta): Promise<string | undefined> {
  return (await db.query(`insert into conta (email, nome, rua, codigo_postal, localidade, concelho_codigo, termos_versao, termos_aceites_em)
    values ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz) on conflict (email) do nothing returning id`,
  [email, d.nome, d.morada.rua, d.morada.codigoPostal, d.morada.localidade, d.morada.concelho, d.termosVersao, d.termosAceitesEm])).rows[0]?.id;
}

export async function atualizarConta(db: Db, id: string, nome?: string, m?: MoradaEntrada) {
  await db.query(`update conta set nome = coalesce($2, nome), rua = coalesce($3, rua), codigo_postal = coalesce($4, codigo_postal),
    localidade = coalesce($5, localidade), concelho_codigo = coalesce($6, concelho_codigo) where id = $1`,
  [id, nome ?? null, m?.rua ?? null, m?.codigoPostal ?? null, m?.localidade ?? null, m?.concelho ?? null]);
}

/** Uma verificação só vale para o stand e o NIF que foram verificados. */
export async function atualizarTipo(db: Db, id: string, t: MudancaTipo) {
  const [stand, nif] = t.tipo === 'lojista' ? [t.nomeStand, t.nif] : [null, null];
  await db.query(`update conta set tipo = $2, nome_stand = $3::text, nif = $4::text,
    lojista_verificado_em = case when nome_stand = $3::text and nif = $4::text then lojista_verificado_em end where id = $1`, [id, t.tipo, stand, nif]);
}

/** Apaga também as sessões, em cascata, e tudo o que está guardado com este email. */
export async function apagarConta(db: Db, id: string) {
  await db.query(`with c as (delete from conta where id = $1 returning email), p as (delete from pausa where email in (select email from c)),
    r as (delete from recuperacao where email in (select email from c)) delete from entrada where email in (select email from c)`, [id]);
}
