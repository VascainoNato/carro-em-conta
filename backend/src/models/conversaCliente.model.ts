import { EM_CONVERSA } from '../config/solicitacoes.ts';
import type { Db } from '../types/db.types.ts';

/** Se ainda se pode escrever: enquanto o pedido decorre, e depois do negócio feito. "a" é o atendimento e "s" a solicitação. */
export const ABERTA = `(a.estado = 'feito' or a.estado = any('{${EM_CONVERSA.join(',')}}'::text[]) and s.estado <> 'encerrada')`;

/** A conversa deste pedido com esta loja, ou a que já existia. */
export async function abrirConversa(t: Db, atendimento: string): Promise<{ id: string; nova: boolean }> {
  const nova = (await t.query("insert into conversa (loja_id, tipo, atendimento_id) select loja_id, 'cliente', id from atendimento where id = $1 on conflict (atendimento_id) do nothing returning id", [atendimento])).rows[0]?.id;
  return { id: nova ?? (await conversaDe(t, atendimento))!, nova: !!nova };
}
export async function conversaDe(db: Db, atendimento: string): Promise<string | null> {
  return (await db.query('select id from conversa where atendimento_id = $1', [atendimento])).rows[0]?.id ?? null;
}
/** Ficam o particular, quem trata do pedido e o responsável da loja. Quem passa a tratar vê o que já se disse. Devolve quem está e quem saiu. */
export async function acertarPessoas(t: Db, conversa: string): Promise<string[]> {
  const antes = (await t.query('select conta_id from participante where conversa_id = $1 and saiu_em is null', [conversa])).rows.map((l: any) => l.conta_id as string);
  const agora = (await t.query(`select distinct x.id from conversa v join atendimento a on a.id = v.atendimento_id join solicitacao s on s.id = a.solicitacao_id join loja l on l.id = a.loja_id
    cross join lateral unnest(array[s.conta_id, a.responsavel_id, l.dono_id]) x(id) where v.id = $1 and x.id is not null`, [conversa])).rows.map((l: any) => l.id as string);
  await t.query('update participante set saiu_em = now() where conversa_id = $1 and saiu_em is null and conta_id <> all($2::uuid[])', [conversa, agora]);
  await t.query('insert into participante (conversa_id, conta_id) select $1, unnest($2::uuid[]) on conflict (conversa_id, conta_id) do update set saiu_em = null', [conversa, agora]);
  return [...new Set([...antes, ...agora])];
}
/** A proposta que está a valer, e em nome de quem entra na conversa. */
export async function propostaEmVigor(t: Db, atendimento: string): Promise<{ id: string; autor: string; mensagem: string | null } | null> {
  return (await t.query(`select o.id, o.mensagem, coalesce(a.responsavel_id, l.dono_id) autor from atendimento a join loja l on l.id = a.loja_id join proposta o on o.consulta_id = a.consulta_id
    where a.id = $1 and o.desativada_em is null order by o.criada_em desc, o.id limit 1`, [atendimento])).rows[0] ?? null;
}
export async function gravarProposta(t: Db, conversa: string, autor: string, proposta: string, texto: string) {
  await t.query('insert into mensagem (conversa_id, autor_id, chave, texto, proposta_id) values ($1, $2, gen_random_uuid(), $3, $4)', [conversa, autor, texto, proposta]);
}
export async function gravarMensagem(t: Db, conversa: string, autor: string, texto: string) {
  await t.query('insert into mensagem (conversa_id, autor_id, chave, texto) values ($1, $2, gen_random_uuid(), $3)', [conversa, autor, texto]);
}
/** Quem está nas conversas de uma solicitação. */
export async function pessoasNasConversas(db: Db, solicitacao: string): Promise<string[]> {
  return (await db.query('select distinct p.conta_id from participante p join conversa v on v.id = p.conversa_id join atendimento a on a.id = v.atendimento_id where a.solicitacao_id = $1 and p.saiu_em is null', [solicitacao])).rows.map((l: any) => l.conta_id);
}
/** Os ficheiros das conversas desta pessoa com as lojas, e os que enviou e não chegaram a seguir. Ler antes de apagar a conta: depois, já não se sabe quais eram. */
export async function ficheirosDoCliente(db: Db, conta: string): Promise<{ id: string; loja: string }[]> {
  return (await db.query(`select x.id, x.loja_id loja from anexo x left join mensagem m on m.id = x.mensagem_id left join conversa v on v.id = m.conversa_id left join atendimento a on a.id = v.atendimento_id left join solicitacao s on s.id = a.solicitacao_id
    where s.conta_id = $1 or (m.id is null and x.autor_id = $1)`, [conta])).rows;
}
/** Tira do banco os que enviou e não seguiram. Os outros saem com a conversa. */
export async function apagarSoltosDe(t: Db, conta: string) { await t.query('delete from anexo where autor_id = $1 and mensagem_id is null', [conta]); }
