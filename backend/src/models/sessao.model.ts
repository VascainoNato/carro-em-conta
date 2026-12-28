import { NOTIFICACOES_DIAS } from '../config/conta.ts';
import type { NovaConta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';

/** undefined quando outro pedido para o mesmo email chegou ao mesmo tempo. */
export async function inserirEntrada(db: Db, e: { email: string; codigoHash: string; dados: NovaConta | null; minutos: number }): Promise<string | undefined> {
  return (await db.query(`insert into entrada (email, codigo_hash, dados, minuto, expira_em)
    values ($1, $2, $3::jsonb, floor(extract(epoch from now()) / 60), now() + make_interval(mins => $4::int))
    on conflict (email, minuto) do nothing returning id`, [e.email, e.codigoHash, e.dados && JSON.stringify(e.dados), e.minutos])).rows[0]?.id;
}

/** "aberta" quer dizer por usar e dentro do prazo. */
export async function lerEntrada(db: Db, id: string): Promise<{ email: string; codigo_hash: string; dados: NovaConta | null; aberta: boolean } | undefined> {
  return (await db.query('select email, codigo_hash, dados, usada_em is null and expira_em > now() aberta from entrada where id = $1', [id])).rows[0];
}

/** Gasta uma tentativa antes de comparar, para pedidos simultâneos não passarem do limite. Devolve quantas já se gastaram. */
export async function gastarTentativa(db: Db, id: string, maximo: number): Promise<number | undefined> {
  return (await db.query(`update entrada set tentativas = tentativas + 1 where id = $1 and usada_em is null and expira_em > now() and tentativas < $2
    returning tentativas`, [id, maximo])).rows[0]?.tentativas;
}

/** false se o código já tiver sido usado. */
export async function usarEntrada(db: Db, id: string): Promise<boolean> {
  return (await db.query('update entrada set usada_em = now(), dados = null where id = $1 and usada_em is null returning id', [id])).rows.length > 0;
}

export async function inserirSessao(db: Db, tokenHash: string, contaId: string, dias: number) {
  await db.query('insert into sessao (token_hash, conta_id, expira_em) values ($1, $2, now() + make_interval(days => $3::int))', [tokenHash, contaId, dias]);
}

export async function contaDaSessao(db: Db, tokenHash: string): Promise<string | undefined> {
  return (await db.query('select s.conta_id from sessao s join conta c on c.id = s.conta_id where s.token_hash = $1 and s.expira_em > now() and c.suspensa_em is null', [tokenHash])).rows[0]?.conta_id;
}

export async function apagarSessao(db: Db, tokenHash: string) {
  await db.query('delete from sessao where token_hash = $1', [tokenHash]);
}

/** As entradas ficam um dia, sem os dados do registo, porque o limite diário as conta. */
export async function apagarExpirados(db: Db) {
  await db.query('update entrada set dados = null where dados is not null and expira_em <= now()');
  await db.query(`delete from entrada where criada_em < now() - interval '1 day'`);
  await db.query(`delete from pausa where cardinality(falhas) = 0 or coalesce(ate, falhas[cardinality(falhas)]) < now() - interval '1 day'`);
  await db.query(`delete from recuperacao where criada_em < now() - interval '1 day'`);
  await db.query(`delete from convite where expira_em < now() - interval '30 days'`);
  await db.query('delete from notificacao where criada_em < now() - make_interval(days => $1::int)', [NOTIFICACOES_DIAS]);
  await db.query('delete from partilha where expira_em <= now()');
  await db.query('delete from sessao where expira_em <= now()');
  await db.query(`delete from envio where feito_em < now() - interval '1 day'`);
}
