import type { Db } from '../types/db.types.ts';
import type { Notificacao, NovoAviso } from '../types/notificacao.types.ts';

const LER = `select n.id, n.tipo, n.dados, n.criada_em, n.lida_em, s.nome pessoa, d.nome_stand loja from notificacao n
  left join conta s on s.id = n.sobre_id left join loja l on l.id = n.loja_id left join conta d on d.id = l.dono_id`;
const tratar = (l: any): Notificacao => ({ id: Number(l.id), tipo: l.tipo, dados: l.dados, pessoa: l.pessoa, loja: l.loja, criadaEm: new Date(l.criada_em).toISOString(), lida: l.lida_em !== null });

/** Um por conta. Devolve os ids. */
export async function gravarNotificacoes(db: Db, a: NovoAviso): Promise<number[]> {
  return (await db.query(`insert into notificacao (conta_id, loja_id, sobre_id, tipo, dados) select c, $2::uuid, $3::uuid, $4, $5::jsonb from unnest($1::uuid[]) c returning id`,
    [a.para, a.loja ?? null, a.sobre ?? null, a.tipo, JSON.stringify(a.dados)])).rows.map((l: any) => Number(l.id));
}

/** As mais recentes primeiro. */
export async function listarNotificacoes(db: Db, contaId: string, quantas: number): Promise<Notificacao[]> {
  return (await db.query(`${LER} where n.conta_id = $1 order by n.id desc limit $2::int`, [contaId, quantas])).rows.map(tratar);
}

export async function contarPorLer(db: Db, contaId: string): Promise<number> {
  return (await db.query('select count(*)::int n from notificacao where conta_id = $1 and lida_em is null', [contaId])).rows[0].n;
}

/** Só até à que a pessoa viu: as que chegaram entretanto ficam por ler. */
export async function marcarLidas(db: Db, contaId: string, ate: number) {
  await db.query('update notificacao set lida_em = now() where conta_id = $1 and id <= $2::bigint and lida_em is null', [contaId, ate]);
}

/** Só os da própria conta. */
export async function eliminarNotificacao(db: Db, contaId: string, id: number) {
  await db.query('delete from notificacao where conta_id = $1 and id = $2::bigint', [contaId, id]);
}
export async function eliminarNotificacoesAte(db: Db, contaId: string, ate: number) {
  await db.query('delete from notificacao where conta_id = $1 and id <= $2::bigint', [contaId, ate]);
}

/** As mensagens que esta pessoa ainda não leu nesta conversa, como no menu do chat. */
const POR_LER = `select count(*)::int from mensagem m where m.conversa_id = p.conversa_id and m.id > greatest(p.lida, p.desde) and m.autor_id is distinct from p.conta_id and m.apagada_em is null`;
/** Troca o aviso que cada pessoa tinha desta conversa por um novo, com o total. Devolve quem ficou avisado. A conversa fica presa até ao fim da transação: duas mensagens ao mesmo tempo não deixam dois avisos. */
export async function gravarAvisoMensagem(t: Db, { loja, autor, conversa }: { loja: string; autor: string; conversa: string }): Promise<string[]> {
  await t.query('select 1 from conversa where id = $1 for no key update', [conversa]);
  await t.query(`delete from notificacao where loja_id = $1 and tipo = 'mensagem' and dados->>'conversa' = $2 and conta_id <> $3`, [loja, conversa, autor]);
  return (await t.query(`insert into notificacao (conta_id, loja_id, sobre_id, tipo, dados)
    select x.conta_id, $1::uuid, $3::uuid, 'mensagem', jsonb_build_object('conversa', x.id, 'onde', x.tipo, 'nome', coalesce(x.nome, x.outro), 'total', x.total)
    from (select p.conta_id, v.id, v.tipo, v.nome, (select case when s.conta_id = p.conta_id then d.nome_stand else k.nome end from atendimento a join solicitacao s on s.id = a.solicitacao_id join conta k on k.id = s.conta_id join loja l on l.id = a.loja_id join conta d on d.id = l.dono_id where a.id = v.atendimento_id) outro, (${POR_LER}) total from participante p join conversa v on v.id = p.conversa_id join conta c on c.id = p.conta_id
      where v.id = $2::uuid and v.loja_id = $1::uuid and p.saiu_em is null and c.suspensa_em is null and p.conta_id <> $3::uuid) x where x.total > 0 returning conta_id`, [loja, conversa, autor])).rows.map((l: any) => l.conta_id);
}
/** Depois de ler, de apagar uma mensagem ou de sair do grupo: o total acerta-se e, sem nada por ler, o aviso sai. */
export async function acertarAvisosMensagem(db: Db, loja: string, conversa: string) {
  await db.query(`with a as (select n.id, coalesce((select (${POR_LER}) from participante p where p.conversa_id = $2::uuid and p.conta_id = n.conta_id and p.saiu_em is null), 0) total
      from notificacao n where n.loja_id = $1::uuid and n.tipo = 'mensagem' and n.dados->>'conversa' = $2::text),
    fora as (delete from notificacao where id in (select id from a where total = 0))
    update notificacao n set dados = jsonb_set(n.dados, '{total}', to_jsonb(a.total)) from a where a.id = n.id and a.total > 0`, [loja, conversa]);
}

/** Com o email da conta. Undefined se o aviso ou o acesso da pessoa já não existirem. */
export async function notificacaoPorEnviar(db: Db, id: number): Promise<{ email: string; aviso: Notificacao } | undefined> {
  const l = (await db.query(`select x.*, c.email from (${LER} where n.id = $1::bigint) x join notificacao n on n.id = x.id join conta c on c.id = n.conta_id where c.suspensa_em is null`, [id])).rows[0];
  return l && { email: l.email, aviso: tratar(l) };
}
