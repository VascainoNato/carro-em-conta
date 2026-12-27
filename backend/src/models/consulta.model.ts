import type { ConsultaLoja } from '../types/loja.types.ts';
import type { AcessosConsulta, Consulta, ConsultaCancelada, ConsultaVista, PedidoConsulta, ResultadoConsulta, VistoConsulta } from '../types/consulta.types.ts';
import type { Db } from '../types/db.types.ts';

const tratar = (l: any): Consulta => ({ id: l.id, numero: l.numero, nome: l.nome, tipo: 'avaliacao', ...l.pedido, ...l.resultado, feitaEm: new Date(l.feita_em).toISOString(), partilhadaEm: l.partilhada_em && new Date(l.partilhada_em).toISOString() });

const COLUNAS = 'id, numero, nome, pedido, resultado, feita_em, partilhada_em';

export async function listarConsultas(db: Db, contaId: string): Promise<Consulta[]> {
  return (await db.query(`select ${COLUNAS} from consulta where conta_id = $1 and cancelada_em is null order by feita_em desc`, [contaId])).rows.map(tratar);
}
export async function listarCanceladas(db: Db, contaId: string): Promise<ConsultaCancelada[]> {
  return (await db.query('select id, numero, nome, pedido, feita_em, cancelada_em from consulta where conta_id = $1 and cancelada_em is not null order by cancelada_em desc, feita_em desc', [contaId])).rows.map(({ pedido: p, ...l }: any) => ({
    id: l.id, numero: l.numero, nome: l.nome, tipo: p.tipo ?? 'avaliacao', operacao: p.contas?.operacao ?? p.entrada?.operacao ?? null,
    carros: (p.modelos ?? [p.entrada]).map((m: any) => ({ marca: m.marca, modelo: m.modelo, ano: m.ano ?? null })), feitaEm: new Date(l.feita_em).toISOString(), canceladaEm: new Date(l.cancelada_em).toISOString(),
  }));
}

interface QuemAbre { contaId: string; daLoja: string | null; noChat: string | null }
/** A consulta $2, se for desta conta, da loja indicada, ou se alguém a tiver partilhado numa conversa em que esta conta está. */
const COM_ACESSO = `from consulta c cross join lateral (select bool_or(m.com_contas) com_contas from mensagem m join conversa v on v.id = m.conversa_id join participante p on p.conversa_id = v.id
      where m.consulta_id = c.id and m.apagada_em is null and v.loja_id = $4::uuid and p.conta_id = $1 and p.saiu_em is null and m.id > p.desde) chat
    where c.id = $2 and (conta_id = $1 or loja_id = $3::uuid or chat.com_contas is not null)`;

/**
 * Uma cancelada não abre para ninguém, nem para quem a fez. As outras, só para quem tem acesso. O resultado inteiro não vai na lista, que ficava pesada.
 * "comContas" é falso para quem só a recebeu sem as contas do lucro: nunca lhe devolver a consulta inteira.
 */
export async function obterConsulta(db: Db, { contaId, daLoja, noChat }: QuemAbre, id: string): Promise<{ consulta: ConsultaVista; comContas: boolean } | null> {
  const l = (await db.query(`select ${COLUNAS}, visto, coalesce(conta_id = $1 or loja_id = $3::uuid, false) or coalesce(chat.com_contas, false) com_contas ${COM_ACESSO} and cancelada_em is null`, [contaId, id, daLoja, noChat])).rows[0];
  return l ? { consulta: { ...tratar(l), visto: l.visto }, comContas: l.com_contas } : null;
}

/** Se está cancelada, e se foi esta conta que a fez. Null se estiver ativa, não existir ou esta conta não a pudesse abrir. */
export async function obterCancelada(db: Db, { contaId, daLoja, noChat }: QuemAbre, id: string): Promise<{ propria: boolean } | null> {
  return (await db.query(`select conta_id = $1 propria ${COM_ACESSO} and cancelada_em is not null`, [contaId, id, daLoja, noChat])).rows[0] ?? null;
}

/** As consultas feitas na loja, com quem as fez. O que cada um fez antes de entrar não vem. */
export async function listarConsultasLoja(db: Db, lojaId: string, colaborador: string | undefined, pagina: number, quantas: number): Promise<{ consultas: ConsultaLoja[]; total: number }> {
  const filtro = 'q.loja_id = $1 and q.cancelada_em is null and ($2::uuid is null or q.conta_id = $2::uuid)', valores = [lojaId, colaborador ?? null];
  const [linhas, n] = await Promise.all([
    db.query(`select q.id, q.numero, q.nome, q.pedido, q.resultado, q.feita_em, q.partilhada_em, c.id autor_id, c.nome autor from consulta q join conta c on c.id = q.conta_id where ${filtro} order by q.feita_em desc, q.id limit $3 offset $4`, [...valores, quantas, (pagina - 1) * quantas]),
    db.query(`select count(*)::int n from consulta q where ${filtro}`, valores),
  ]);
  return { total: n.rows[0].n, consultas: linhas.rows.map((l: any) => ({ ...tratar(l), autor: { id: l.autor_id, nome: l.autor } })) };
}

/** O que faz de duas consultas do mesmo dia a mesma: 1 resultado, 1 linha. */
function identidade(p: PedidoConsulta): unknown {
  // Na calculadora cada valor que muda refaz as contas: conta o carro, e ficam as últimas contas.
  if (p.tipo === 'calculadora') { const { marca, modelo, ano, km, combustivel, caixa } = p.entrada; return { tipo: p.tipo, carro: { marca, modelo, ano, km, combustivel, caixa } }; }
  // Comparar A com B é o mesmo que comparar B com A.
  if (p.tipo === 'comparacao') return { tipo: p.tipo, modelos: p.modelos.map(m => JSON.stringify(m)).sort() };
  return { entrada: p.entrada, contas: p.contas };
}

/** Ficam todas. Repetir a mesma consulta no mesmo dia atualiza a que já existe, com o mesmo número e nome; noutro dia é outra, para não se perder o que se viu antes. */
export async function guardarConsulta(db: Db, { contaId, lojaId }: { contaId: string; lojaId: string | null }, p: PedidoConsulta, r: ResultadoConsulta, visto: VistoConsulta, dia: string): Promise<Consulta> {
  const gravar = async () => (await db.query(`insert into consulta (conta_id, pedido, resultado, chave, visto, loja_id) values ($1, $2::jsonb, $3::jsonb, md5($4::jsonb::text) || ':' || $6::text, $5::jsonb, $7)
    on conflict (conta_id, chave) do update set pedido = excluded.pedido, resultado = excluded.resultado, visto = excluded.visto, loja_id = excluded.loja_id, feita_em = now()
    returning ${COLUNAS}`, [contaId, JSON.stringify(p), JSON.stringify(r), JSON.stringify(identidade(p)), JSON.stringify(visto), dia, lojaId])).rows[0];
  // O número é ao acaso: se já existir, o banco recusa e tenta-se com outro.
  const repetido = (e: any) => { if (e?.code !== '23505' || e.constraint !== 'consulta_numero') throw e; return gravar(); };
  return tratar(await gravar().catch(repetido).catch(repetido));
}

/** Undefined se não for desta conta. */
export async function estadoDaPropria(db: Db, contaId: string, id: string): Promise<'ativa' | 'cancelada' | undefined> {
  const l = (await db.query('select cancelada_em from consulta where conta_id = $1 and id = $2', [contaId, id])).rows[0];
  return l && (l.cancelada_em ? 'cancelada' : 'ativa');
}
export async function idDoNumero(db: Db, numero: string): Promise<string | undefined> {
  return (await db.query('select id from consulta where numero = $1', [numero])).rows[0]?.id;
}

/** Só se for desta conta. A chave muda, para fazer a mesma consulta outra vez criar uma nova. Falso se já estava cancelada. */
export async function cancelarConsulta(db: Db, contaId: string, id: string): Promise<boolean> {
  return (await db.query(`update consulta set cancelada_em = now(), chave = chave || ':' || id where conta_id = $1 and id = $2 and cancelada_em is null returning id`, [contaId, id])).rows.length > 0;
}
/** Volta à chave que tinha, se entretanto não se fez outra igual. */
export async function reativarConsulta(db: Db, contaId: string, id: string): Promise<Consulta | null> {
  const l = (await db.query(`update consulta c set cancelada_em = null, chave = case when exists (select 1 from consulta o where o.conta_id = c.conta_id and o.chave = replace(c.chave, ':' || c.id, '')) then c.chave else replace(c.chave, ':' || c.id, '') end
    where conta_id = $1 and id = $2 and cancelada_em is not null returning ${COLUNAS}`, [contaId, id])).rows[0];
  return l ? tratar(l) : null;
}
export async function renomearConsulta(db: Db, contaId: string, id: string, nome: string | null): Promise<Consulta | null> {
  const l = (await db.query(`update consulta set nome = $3 where conta_id = $1 and id = $2 and cancelada_em is null returning ${COLUNAS}`, [contaId, id, nome])).rows[0];
  return l ? tratar(l) : null;
}

/** A quem foi enviada no chat, uma linha por conversa. Só conta quem ainda está nela e já lá estava nesse dia. */
export async function listarPartilhadas(db: Db, contaId: string, id: string): Promise<AcessosConsulta['conversas']> {
  return (await db.query(`select v.id, v.tipo, v.nome, x.com_contas, x.enviada_em, array(select c.nome from participante p join conta c on c.id = p.conta_id
      where p.conversa_id = v.id and p.saiu_em is null and p.desde < x.ultima and p.conta_id <> $1 and c.suspensa_em is null order by unaccent(lower(c.nome)), c.id) pessoas
    from (select conversa_id, bool_or(com_contas) com_contas, max(criada_em) enviada_em, max(id) ultima from mensagem where consulta_id = $2 and autor_id = $1 and apagada_em is null group by conversa_id) x
    join conversa v on v.id = x.conversa_id order by x.enviada_em desc`, [contaId, id])).rows
    .map((l: any) => ({ id: l.id, tipo: l.tipo, nome: l.nome, pessoas: l.pessoas, comContas: l.com_contas, enviadaEm: new Date(l.enviada_em).toISOString() }));
}
/** A loja cujo responsável a abre, se não for ele que a fez. */
export async function lojaResponsavel(db: Db, id: string): Promise<string | null> {
  return (await db.query('select d.nome_stand from consulta c join loja l on l.id = c.loja_id join conta d on d.id = l.dono_id where c.id = $1 and d.id <> c.conta_id', [id])).rows[0]?.nome_stand ?? null;
}

/** Só se for desta conta. Partilhar outra vez não muda a data. */
export async function marcarPartilhada(db: Db, contaId: string, id: string): Promise<Consulta | null> {
  const l = (await db.query(`update consulta set partilhada_em = coalesce(partilhada_em, now()) where conta_id = $1 and id = $2 and cancelada_em is null returning ${COLUNAS}`, [contaId, id])).rows[0];
  return l ? tratar(l) : null;
}
