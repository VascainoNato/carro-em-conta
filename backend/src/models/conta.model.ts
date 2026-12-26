import type { MoradaEntrada, MudancaTipo, NovaConta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';

export async function contaPorEmail(db: Db, email: string): Promise<string | undefined> {
  return (await db.query('select id from conta where email = $1', [email])).rows[0]?.id;
}

export async function nifEmUso(db: Db, nif: string): Promise<boolean> {
  return (await db.query('select 1 from conta where nif = $1', [nif])).rows.length > 0;
}

export async function contaPorId(db: Db, id: string): Promise<any | undefined> {
  return (await db.query(`select c.*, m.nome concelho, m.distrito, d.nome_stand loja_nome from conta c join concelho m on m.codigo = c.concelho_codigo
    left join loja l on l.id = c.loja_id left join conta d on d.id = l.dono_id where c.id = $1`, [id])).rows[0];
}

/** Se o email já tiver conta, não muda nada e não devolve id. */
export async function inserirConta(db: Db, email: string, d: NovaConta): Promise<string | undefined> {
  return (await db.query(`insert into conta (email, nome, rua, codigo_postal, localidade, concelho_codigo, termos_versao, termos_aceites_em, senha_hash)
    values ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz, $9) on conflict (email) do nothing returning id`,
  [email, d.nome, d.morada.rua, d.morada.codigoPostal, d.morada.localidade, d.morada.concelho, d.termosVersao, d.termosAceitesEm, d.senhaHash])).rows[0]?.id;
}

/** Cria o vendedor e gasta o convite na mesma instrução. Sem id: o convite já não serve ou o email já tem conta. */
export async function inserirVendedor(db: Db, email: string, d: NovaConta): Promise<string | undefined> {
  return (await db.query(`with i as (update convite set usado_em = now() where id = $9 and email = $1 and usado_em is null and cancelado_em is null and expira_em > now()
      and not exists (select 1 from conta where email = $1) returning loja_id)
    insert into conta (email, nome, rua, codigo_postal, localidade, concelho_codigo, termos_versao, termos_aceites_em, senha_hash, tipo, loja_id)
    select $1, $2, $3, $4, $5, $6, $7, $8::timestamptz, $10, 'vendedor', loja_id from i on conflict (email) do nothing returning id`,
  [email, d.nome, d.morada.rua, d.morada.codigoPostal, d.morada.localidade, d.morada.concelho, d.termosVersao, d.termosAceitesEm, d.conviteId, d.senhaHash])).rows[0]?.id;
}

export async function atualizarConta(db: Db, id: string, nome?: string, m?: MoradaEntrada) {
  await db.query(`update conta set nome = coalesce($2, nome), rua = coalesce($3, rua), codigo_postal = coalesce($4, codigo_postal),
    localidade = coalesce($5, localidade), concelho_codigo = coalesce($6, concelho_codigo) where id = $1`,
  [id, nome ?? null, m?.rua ?? null, m?.codigoPostal ?? null, m?.localidade ?? null, m?.concelho ?? null]);
}

export async function mudarSenha(db: Db, id: string, hash: string) {
  await db.query('update conta set senha_hash = $2 where id = $1', [id, hash]);
}

/** Uma verificação só vale para o stand e o NIF que foram verificados. */
export async function atualizarStand(db: Db, id: string, t: Extract<MudancaTipo, { tipo: 'lojista' }>) {
  await db.query(`update conta set tipo = 'lojista', nome_stand = $2::text, nif = $3::text,
    lojista_verificado_em = case when nome_stand = $2::text and nif = $3::text then lojista_verificado_em end where id = $1`, [id, t.nomeStand, t.nif]);
}

/** Os vendedores da loja deste dono ficam com a conta e as consultas deles, como particulares. */
const LIBERTAR = `update conta set tipo = 'particular', loja_id = null, suspensa_em = null where tipo = 'vendedor' and loja_id in (select id from loja where dono_id = $1)`;

/** Volta a particular. A loja acaba, com os convites e tudo o que é dela. */
export async function passarAParticular(db: Db, id: string) {
  await db.query(`with v as (${LIBERTAR}), l as (delete from loja where dono_id = $1)
    update conta set tipo = 'particular', nome_stand = null, nif = null, lojista_verificado_em = null, loja_id = null where id = $1`, [id]);
}

/** Apaga também as sessões e a loja, em cascata, e tudo o que está guardado com este email. */
export async function apagarConta(db: Db, id: string) {
  await db.query(`with v as (${LIBERTAR}), c as (delete from conta where id = $1 returning email), p as (delete from pausa where email in (select email from c)),
    r as (delete from recuperacao where email in (select email from c)) delete from entrada where email in (select email from c)`, [id]);
}
