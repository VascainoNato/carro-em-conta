import type { Db } from '../types/db.types.ts';
import type { FuncaoEquipa, TipoConta } from '../types/conta.types.ts';
import type { Colaborador, Convite, ConviteAberto } from '../types/loja.types.ts';

const data = (d: any) => new Date(d).toISOString();
const ABERTO = 'usado_em is null and cancelado_em is null';

/** O dono vem primeiro, e depois os gerentes. */
export async function listarColaboradores(db: Db, lojaId: string): Promise<Colaborador[]> {
  return (await db.query(`select c.id, c.nome, c.email, c.tipo, c.suspensa_em, c.criada_em, c.limite_compra, (select count(*)::int from consulta q where q.loja_id = $1 and q.conta_id = c.id and q.cancelada_em is null) consultas
    from conta c where c.loja_id = $1 order by c.tipo <> 'lojista', c.tipo <> 'gerente', c.suspensa_em is not null, unaccent(lower(c.nome)), c.id`, [lojaId])).rows
    .map((l: any) => ({ id: l.id, nome: l.nome, email: l.email, funcao: l.tipo, suspenso: l.suspensa_em !== null, desde: data(l.criada_em), consultas: l.consultas, limiteCompra: l.limite_compra === null ? null : Number(l.limite_compra) }));
}

export async function listarConvites(db: Db, lojaId: string): Promise<Convite[]> {
  return (await db.query(`select id, email, funcao, enviado_em, expira_em, expira_em <= now() expirado from convite where loja_id = $1 and ${ABERTO} order by enviado_em desc`, [lojaId])).rows
    .map((l: any) => ({ id: l.id, email: l.email, funcao: l.funcao, enviadoEm: data(l.enviado_em), expiraEm: data(l.expira_em), expirado: l.expirado }));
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

/** Convidar outra vez o mesmo email troca o token: só o último link serve. Undefined se já lá houver um convite para uma função que quem pede não gere. */
export async function gravarConvite(db: Db, c: { lojaId: string; email: string; funcao: FuncaoEquipa; quem: string; geridas: FuncaoEquipa[]; tokenHash: string; dias: number }): Promise<Convite | undefined> {
  const l = (await db.query(`insert into convite (loja_id, email, token_hash, expira_em, funcao, convidado_por) values ($1, $2, $3, now() + make_interval(days => $4::int), $5, $6)
    on conflict (loja_id, email) where ${ABERTO} do update set token_hash = excluded.token_hash, expira_em = excluded.expira_em, enviado_em = now(), envios = convite.envios + 1, funcao = excluded.funcao, convidado_por = excluded.convidado_por
      where convite.funcao = any($7::text[]) returning id, email, funcao, enviado_em, expira_em`, [c.lojaId, c.email, c.tokenHash, c.dias, c.funcao, c.quem, c.geridas])).rows[0];
  return l && { id: l.id, email: l.email, funcao: l.funcao, enviadoEm: data(l.enviado_em), expiraEm: data(l.expira_em), expirado: false };
}

export async function cancelarConvite(db: Db, lojaId: string, id: string, geridas: FuncaoEquipa[]): Promise<boolean> {
  return (await db.query(`update convite set cancelado_em = now() where loja_id = $1 and id = $2 and funcao = any($3::text[]) and ${ABERTO} returning id`, [lojaId, id, geridas])).rows.length > 0;
}

export async function lerConvite(db: Db, tokenHash: string): Promise<(ConviteAberto & { id: string }) | undefined> {
  const l = (await db.query(`select i.id, i.email, i.funcao, i.expira_em, d.nome_stand loja, coalesce(q.nome, d.nome) quem from convite i join loja l on l.id = i.loja_id join conta d on d.id = l.dono_id
    left join conta q on q.id = i.convidado_por
    where i.token_hash = $1 and i.usado_em is null and i.cancelado_em is null and i.expira_em > now()`, [tokenHash])).rows[0];
  return l && { id: l.id, loja: l.loja, convidadoPor: l.quem, email: l.email, funcao: l.funcao, expiraEm: data(l.expira_em) };
}

/** Só mexe nesta loja e nas funções que quem pede gere, nunca no dono. Ao suspender, as sessões acabam na mesma instrução. */
export async function mudarAcesso(db: Db, lojaId: string, contaId: string, ativo: boolean, geridas: FuncaoEquipa[]): Promise<boolean> {
  return (await db.query(`with c as (update conta set suspensa_em = case when $3::boolean then null else coalesce(suspensa_em, now()) end where id = $2 and loja_id = $1 and tipo = any($4::text[]) returning id),
    s as (delete from sessao where not $3::boolean and conta_id in (select id from c)) select id from c`, [lojaId, contaId, ativo, geridas])).rows.length > 0;
}

/** Undefined se não estiver nesta loja ou for o dono. "mudou" é falso se já tinha esta função. */
export async function mudarFuncao(db: Db, lojaId: string, contaId: string, funcao: FuncaoEquipa): Promise<{ mudou: boolean } | undefined> {
  return (await db.query(`with a as (select id, tipo from conta where id = $2 and loja_id = $1 and tipo in ('vendedor', 'gerente') for update)
    update conta c set tipo = $3::text from a where c.id = a.id returning a.tipo <> $3::text mudou`, [lojaId, contaId, funcao])).rows[0];
}

/** Falso se não estiver nesta loja ou se quem pede não gerir esta função. */
export async function mudarLimite(db: Db, lojaId: string, contaId: string, limite: number | null, geridas: FuncaoEquipa[]): Promise<boolean> {
  return (await db.query('update conta set limite_compra = $3::numeric where id = $2 and loja_id = $1 and tipo = any($4::text[]) returning id', [lojaId, contaId, limite, geridas])).rows.length > 0;
}

/** Quem tem estas funções e acesso à loja. */
export async function pessoasCom(db: Db, lojaId: string, funcoes: TipoConta[]): Promise<{ id: string; tipo: TipoConta }[]> {
  return (await db.query('select id, tipo from conta where loja_id = $1 and suspensa_em is null and tipo = any($2::text[])', [lojaId, funcoes])).rows;
}

/** O dono e quem enviou o convite, se ainda tiver acesso. */
export async function quemConvidou(db: Db, conviteId: string): Promise<{ loja: string; contas: string[] }> {
  return (await db.query(`select i.loja_id loja, array(select c.id from conta c where c.loja_id = i.loja_id and c.suspensa_em is null and (c.tipo = 'lojista' or c.id = i.convidado_por)) contas
    from convite i where i.id = $1`, [conviteId])).rows[0];
}

/** Todos menos o dono. */
export async function equipaDa(db: Db, lojaId: string): Promise<string[]> {
  return (await db.query(`select id from conta where loja_id = $1 and tipo <> 'lojista'`, [lojaId])).rows.map((l: any) => l.id);
}

export async function criarLoja(db: Db, donoId: string) {
  await db.query('with l as (insert into loja (dono_id) values ($1) on conflict (dono_id) do update set dono_id = excluded.dono_id returning id) update conta set loja_id = (select id from l) where id = $1', [donoId]);
}
