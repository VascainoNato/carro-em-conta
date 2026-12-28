import type { AnexoChat, Conversa, Mensagem, Pessoa, TipoAnexo } from '../types/chat.types.ts';
import type { Consulta } from '../types/consulta.types.ts';
import type { Db } from '../types/db.types.ts';

/** Quem pede e a loja dele, os dois da sessão. */
export interface Quem { conta: string; loja: string }

/** A conversa é desta loja e a pessoa está nela. Todas as leituras e escritas passam por aqui. $1 é a conta e $2 a loja. */
const MINHAS = 'select p.conversa_id, p.desde, p.lida from participante p join conversa v on v.id = p.conversa_id where p.conta_id = $1 and v.loja_id = $2 and p.saiu_em is null';

const MENSAGEM = `m.id, m.conversa_id, m.chave, m.autor_id, m.texto, m.criada_em, m.apagada_em, m.consulta_id, m.consulta, a.id anexo_id, a.tipo, a.nome, a.mime, a.bytes,
  q.numero consulta_numero, q.nome consulta_nome, q.cancelada_em consulta_cancelada`;
const DE = 'mensagem m left join anexo a on a.mensagem_id = m.id left join consulta q on q.id = m.consulta_id';

/** De uma mensagem apagada não sai nada do que dizia. De uma consulta cancelada não sai o resumo nem o PDF. O nome e o número são os de agora. */
const tratar = (l: any): Mensagem => {
  const apagada = l.apagada_em !== null, cancelada = !!l.consulta_cancelada;
  return {
    id: Number(l.id), conversa: l.conversa_id, chave: l.chave, autor: l.autor_id, texto: apagada ? '' : l.texto, criadaEm: new Date(l.criada_em).toISOString(), apagada,
    anexo: !apagada && !cancelada && l.anexo_id ? { id: l.anexo_id, tipo: l.tipo, nome: l.nome, mime: l.mime, bytes: Number(l.bytes) } : null,
    consulta: !apagada && l.consulta ? { id: l.consulta_id, resumo: cancelada ? null : { ...l.consulta, ...(l.consulta_id && { numero: l.consulta_numero, nome: l.consulta_nome }) } } : null,
  };
};

export async function listarPessoas(db: Db, loja: string): Promise<Pessoa[]> {
  return (await db.query(`select id, nome, tipo, suspensa_em is not null suspensa from conta where loja_id = $1 order by tipo <> 'lojista', unaccent(lower(nome)), id`, [loja])).rows
    .map((l: any) => ({ id: l.id, nome: l.nome, funcao: l.tipo, suspensa: l.suspensa }));
}

/** O grupo de toda a loja cria-se sozinho, e quem chegou entretanto entra a partir da última mensagem. */
export async function garantirGeral(db: Db, loja: string) {
  await db.query(`insert into conversa (loja_id, tipo) values ($1, 'geral') on conflict do nothing`, [loja]);
  await db.query(`insert into participante (conversa_id, conta_id, desde) select v.id, c.id, coalesce((select max(id) from mensagem where conversa_id = v.id), 0)
    from conversa v join conta c on c.loja_id = v.loja_id where v.loja_id = $1 and v.tipo = 'geral' on conflict do nothing`, [loja]);
}

/** As mais recentes, e sempre as que têm mensagens por ler e a que está aberta: sem elas, o aviso do menu contava mal. */
export async function listarConversas(db: Db, q: Quem, quantas: number, aberta?: string): Promise<Conversa[]> {
  return (await db.query(`with minhas as (${MINHAS}), todas as (
    select v.id, v.tipo tipo_conversa, v.nome nome_conversa, u.*, coalesce(u.criada_em, v.criada_em) mexida_em,
      (select count(*)::int from mensagem m where m.conversa_id = v.id and m.id > greatest(n.lida, n.desde) and m.autor_id is distinct from $1 and m.apagada_em is null) por_ler
    from minhas n join conversa v on v.id = n.conversa_id
    left join lateral (select ${MENSAGEM.replace('m.id,', 'm.id mensagem_id,')} from ${DE} where m.conversa_id = v.id and m.id > n.desde order by m.id desc limit 1) u on true)
    select t.*, (select json_agg(json_build_object('id', p.conta_id, 'lida', p.lida)) from participante p where p.conversa_id = t.id and p.saiu_em is null) participantes
    from (select *, row_number() over (order by mexida_em desc, id) n from todas) t where t.n <= $3 or t.por_ler > 0 or t.id = $4::uuid order by t.n`, [q.conta, q.loja, quantas, aberta ?? null])).rows
    .map((l: any) => ({ id: l.id, tipo: l.tipo_conversa, nome: l.nome_conversa, participantes: l.participantes.map((p: any) => ({ id: p.id, lida: Number(p.lida) })), porLer: l.por_ler, ultima: l.mensagem_id ? tratar({ ...l, id: l.mensagem_id }) : null }));
}

/** undefined se a pessoa não estiver nela. "outra" só existe nas conversas a dois. */
export async function lerConversa(db: Db, q: Quem, id: string): Promise<{ tipo: Conversa['tipo']; participantes: string[]; ativas: number } | undefined> {
  const l = (await db.query(`with minhas as (${MINHAS}) select v.tipo, array_agg(p.conta_id) participantes, (count(*) filter (where c.suspensa_em is null))::int ativas
    from minhas n join conversa v on v.id = n.conversa_id join participante p on p.conversa_id = v.id and p.saiu_em is null join conta c on c.id = p.conta_id where v.id = $3 group by v.id`, [q.conta, q.loja, id])).rows[0];
  return l && { tipo: l.tipo, participantes: l.participantes, ativas: l.ativas };
}

/** Abre a conversa a dois, ou a que já existia. undefined se a outra pessoa não for desta loja. */
export async function abrirDireta(db: Db, q: Quem, outra: string): Promise<string | undefined> {
  const par = [q.conta, outra].sort().join(':');
  const id = (await db.query(`insert into conversa (loja_id, tipo, par) select $1, 'direta', $2 where exists (select 1 from conta where id = $3 and loja_id = $1 and suspensa_em is null)
    on conflict (loja_id, par) where par is not null do update set par = excluded.par returning id`, [q.loja, par, outra])).rows[0]?.id;
  if (id) await db.query('insert into participante (conversa_id, conta_id) select $1, unnest($2::uuid[]) on conflict do nothing', [id, [q.conta, outra]]);
  return id;
}

/** Cria o grupo ou muda-lhe o nome. undefined se não for um grupo desta loja em que a pessoa esteja. */
export async function gravarGrupo(db: Db, q: Quem, nome: string, id?: string): Promise<string | undefined> {
  if (!id) return (await db.query(`insert into conversa (loja_id, tipo, nome) values ($1, 'grupo', $2) returning id`, [q.loja, nome])).rows[0].id;
  return (await db.query(`with minhas as (${MINHAS}) update conversa set nome = $4 where id = $3 and tipo = 'grupo' and id in (select conversa_id from minhas) returning id`, [q.conta, q.loja, id, nome])).rows[0]?.id;
}

/** Ficam só estas pessoas, e só se forem da loja. Quem entra, ou volta, vê a partir daqui. */
export async function mudarParticipantes(db: Db, loja: string, conversa: string, contas: string[]) {
  await db.query('update participante set saiu_em = now() where conversa_id = $1 and saiu_em is null and conta_id <> all($2::uuid[])', [conversa, contas]);
  await db.query(`insert into participante as p (conversa_id, conta_id, desde) select $1, c.id, coalesce((select max(id) from mensagem where conversa_id = $1), 0) from conta c where c.loja_id = $2 and c.id = any($3::uuid[])
    on conflict (conversa_id, conta_id) do update set saiu_em = null, desde = excluded.desde where p.saiu_em is not null`, [conversa, loja, contas]);
}

/** Da mais nova para a mais antiga. */
export async function listarMensagens(db: Db, q: Quem, conversa: string, antes: number | undefined, quantas: number): Promise<Mensagem[]> {
  return (await db.query(`with minhas as (${MINHAS}) select ${MENSAGEM} from ${DE} join minhas n on n.conversa_id = m.conversa_id
    where m.conversa_id = $3 and m.id > n.desde and ($4::bigint is null or m.id < $4::bigint) order by m.id desc limit $5`, [q.conta, q.loja, conversa, antes ?? null, quantas])).rows.map(tratar);
}

/** Grava e prende o anexo na mesma instrução. A mesma chave devolve a mensagem que já existe. undefined se a pessoa não puder escrever aqui ou o anexo não for dela. */
export async function inserirMensagem(db: Db, q: Quem, m: { conversa: string; chave: string; texto: string; anexo?: string; consulta?: Consulta; comContas?: boolean }): Promise<{ mensagem: Mensagem; nova: boolean } | undefined> {
  const { rows } = await db.query(`with minhas as (${MINHAS}), a as (select id from anexo where id = $6::uuid and autor_id = $1 and loja_id = $2 and mensagem_id is null),
    m as (insert into mensagem (conversa_id, autor_id, chave, texto, consulta_id, consulta, com_contas) select conversa_id, $1, $4, $5, $7::uuid, $8::jsonb, $9::boolean from minhas where conversa_id = $3 and ($6::uuid is null or exists (select 1 from a))
      on conflict (autor_id, chave) do nothing returning id),
    u as (update anexo set mensagem_id = (select id from m) where id = (select id from a) and exists (select 1 from m)) select id from m`,
  [q.conta, q.loja, m.conversa, m.chave, m.texto, m.anexo ?? null, m.consulta?.id ?? null, m.consulta ? JSON.stringify(m.consulta) : null, m.comContas ?? true]);
  const l = (await db.query(`select ${MENSAGEM} from ${DE} where m.autor_id = $1 and m.chave = $2 and m.conversa_id = $3`, [q.conta, m.chave, m.conversa])).rows[0];
  return l && { mensagem: tratar(l), nova: rows.length > 0 };
}

/** Só a própria. Devolve a conversa e o ficheiro, que sai do disco a seguir. */
export async function apagarMensagem(db: Db, q: Quem, id: number): Promise<{ conversa: string; anexo: string | null } | undefined> {
  const l = (await db.query(`with minhas as (${MINHAS}), m as (update mensagem set apagada_em = now(), texto = '', consulta = null, consulta_id = null where id = $3 and autor_id = $1 and apagada_em is null and conversa_id in (select conversa_id from minhas) returning id, conversa_id),
    a as (delete from anexo where mensagem_id in (select id from m) returning id) select m.conversa_id, (select id from a) anexo from m`, [q.conta, q.loja, id])).rows[0];
  return l && { conversa: l.conversa_id, anexo: l.anexo };
}

/** Retira a consulta de uma conversa: as mensagens com ela e os PDF. Quem a fez pode já não estar na conversa. */
export async function retirarConsulta(db: Db, contaId: string, consulta: string, conversa: string): Promise<{ id: number; anexo: string | null; loja: string | null }[]> {
  return (await db.query(`with m as (update mensagem set apagada_em = now(), texto = '', consulta = null, consulta_id = null where consulta_id = $2 and autor_id = $1 and conversa_id = $3 and apagada_em is null returning id),
    a as (delete from anexo where mensagem_id in (select id from m) returning id, mensagem_id, loja_id) select m.id, a.id anexo, a.loja_id from m left join a on a.mensagem_id = m.id`, [contaId, consulta, conversa])).rows
    .map((l: any) => ({ id: Number(l.id), anexo: l.anexo, loja: l.loja_id }));
}
export async function participantesDe(db: Db, conversa: string): Promise<string[]> {
  return (await db.query('select conta_id from participante where conversa_id = $1 and saiu_em is null', [conversa])).rows.map((l: any) => l.conta_id);
}
/** As conversas onde estas consultas estão, com quem está nelas. */
export async function conversasCom(db: Db, consulta: string): Promise<{ conversa: string; participantes: string[] }[]> {
  return (await db.query(`select p.conversa_id conversa, array_agg(p.conta_id) participantes from participante p where p.saiu_em is null
    and p.conversa_id in (select conversa_id from mensagem where consulta_id = $1) group by p.conversa_id`, [consulta])).rows;
}

/** Nunca anda para trás nem passa da última mensagem. undefined se nada mudou. */
export async function marcarLida(db: Db, q: Quem, conversa: string, ate: number): Promise<number | undefined> {
  const l = (await db.query(`with minhas as (${MINHAS}) update participante p set lida = x.ate from (select least($4::bigint, coalesce(max(id), 0)) ate from mensagem where conversa_id = $3) x
    where p.conversa_id = $3 and p.conta_id = $1 and p.conversa_id in (select conversa_id from minhas) and p.lida < x.ate returning p.lida`, [q.conta, q.loja, conversa, ate])).rows[0];
  return l && Number(l.lida);
}

export async function bytesDaLoja(db: Db, loja: string): Promise<number> {
  return Number((await db.query('select coalesce(sum(bytes), 0) n from anexo where loja_id = $1', [loja])).rows[0].n);
}
export async function inserirAnexo(db: Db, q: Quem, a: { id: string; tipo: TipoAnexo; nome: string; mime: string; bytes: number }): Promise<AnexoChat> {
  await db.query('insert into anexo (id, loja_id, autor_id, tipo, nome, mime, bytes) values ($1, $2, $3, $4, $5, $6, $7)', [a.id, q.loja, q.conta, a.tipo, a.nome, a.mime, a.bytes]);
  return a;
}
/** Quem está na conversa e já lá estava quando o ficheiro foi enviado, ou quem o acabou de enviar. O PDF de uma consulta cancelada não abre. */
export async function obterAnexo(db: Db, q: Quem, id: string): Promise<AnexoChat | undefined> {
  const l = (await db.query(`with minhas as (${MINHAS}) select a.id, a.tipo, a.nome, a.mime, a.bytes from anexo a left join mensagem m on m.id = a.mensagem_id left join minhas n on n.conversa_id = m.conversa_id left join consulta q on q.id = m.consulta_id
    where q.cancelada_em is null and a.id = $3 and a.loja_id = $2 and ((m.id is null and a.autor_id = $1) or m.id > n.desde)`, [q.conta, q.loja, id])).rows[0];
  return l && { ...l, bytes: Number(l.bytes) };
}
export async function apagarAnexosSoltos(db: Db, horas: number): Promise<{ id: string; loja: string }[]> {
  return (await db.query('delete from anexo where mensagem_id is null and criado_em < now() - make_interval(hours => $1::int) returning id, loja_id loja', [horas])).rows;
}
