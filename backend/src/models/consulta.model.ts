import type { ConsultaLoja } from '../types/loja.types.ts';
import { passoDe } from '../config/processos.ts';
import { saltar } from '../hooks/pagina.hook.ts';
import { palavrasDe } from '../hooks/pesquisa.hook.ts';
import type { Fatia } from '../types/pagina.types.ts';
import { VER } from '../types/consulta.types.ts';
import type { AcessosConsulta, Consulta, ConsultaCancelada, ConsultaVista, FiltroAvancado, FiltroLista, Interesse, NovaConsulta, PedidoConsulta, ResultadoConsulta, ResumoConsultas, Ver, VistoConsulta } from '../types/consulta.types.ts';
import type { TipoConta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import { COM_COLUNA } from './quadro.model.ts';

export const tratar = (l: any): Consulta => ({ id: l.id, numero: l.numero, nome: l.nome, tipo: 'avaliacao', ...l.pedido, ...l.resultado, ...(l.intencao && { interesse: { intencao: l.intencao, prazo: l.prazo } }), ...(l.simula && { simula: l.simula }), feitaEm: new Date(l.feita_em).toISOString(), partilhadaEm: l.partilhada_em && new Date(l.partilhada_em).toISOString(), ...(l.estado && l.estado !== 'consulta' && { estado: l.estado, ...(passoDe(l.estado, l.passo) && { passo: passoDe(l.estado, l.passo) }) }) });

/** Onde está no quadro da loja, e o nome que ela deu a essa coluna. */
const NO_QUADRO = `(select p.estado from processo p where p.consulta_id = consulta.id) estado, (select qc.nome from processo p ${COM_COLUNA} where p.consulta_id = consulta.id) passo`;
const COLUNAS = 'id, numero, nome, pedido, resultado, feita_em, partilhada_em, intencao, prazo, (select a.solicitacao_id from atendimento a where a.id = atendimento_id) simula';

/** O que cada escolha da lista quer dizer. */
const resposta = (r: string) => `resposta = '${r}'`;
const NORMAL = `(resultado->'veredicto'->>'codigo' = 'preco-normal')`;
const SERVE: Record<Ver, string> = {
  // No semáforo do site, o preço normal é amarelo. A coluna junta-o às boas, por isso troca-se aqui.
  boas: `(${resposta('boas')} and not ${NORMAL})`, medias: `(${resposta('medias')} or ${resposta('boas')} and ${NORMAL})`, mas: resposta('mas'), 'sem-avaliacao': resposta('sem-avaliacao'),
  partilhadas: 'partilhada_em is not null', 'por-partilhar': 'partilhada_em is null', semana: `feita_em > now() - interval '7 days'`,
};

/** As ativas desta conta que cumprem os filtros. Os valores vão sempre à parte, nunca no texto do SQL. */
function filtrarAtivas(contaId: string, f: FiltroLista): { onde: string; valores: unknown[] } {
  const valores: unknown[] = [contaId], c = ['conta_id = $1', 'cancelada_em is null'];
  const juntar = (v: unknown, sql: (n: string) => string) => { if (v !== undefined) { valores.push(v); c.push(sql(`$${valores.length}`)); } };
  // Cada palavra tem de ser o início de uma palavra. Só com sinais, como "???", não há nada que sirva.
  const palavras = (coluna: string, texto?: string) => { if (texto) { const l = palavrasDe(texto); if (l.length) juntar(l.map(p => `% ${p}%`), n => `${coluna} like all(${n}::text[])`); else c.push('false'); } };
  const dia = (n: string) => `(${n}::date)::timestamp at time zone 'Europe/Lisbon'`;
  juntar(f.tipo, n => `tipo_lista = ${n}`);
  if (f.ver) c.push(SERVE[f.ver]);
  palavras('nomes', f.nome); palavras('carros', f.veiculo);
  if (f.resultado === 'sem-avaliacao') c.push(SERVE['sem-avaliacao']); else juntar(f.resultado, n => `resultado->'veredicto'->>'codigo' = ${n}`);
  juntar(f.dataMin, n => `feita_em >= ${dia(n)}`); juntar(f.dataMax, n => `feita_em < ${dia(`(${n}::date + 1)`)}`);
  // Numa comparação basta que um dos carros sirva.
  if (f.anoMin !== undefined || f.anoMax !== undefined) { valores.push(f.anoMin ?? null, f.anoMax ?? null); const n = valores.length; c.push(`exists (select 1 from unnest(anos) a where a >= coalesce($${n - 1}::int, a) and a <= coalesce($${n}::int, a))`); }
  // Quem indicou um intervalo aparece se ele se cruzar com o que se procura.
  juntar(f.kmMin, n => `km_ate >= ${n}::numeric`); juntar(f.kmMax, n => `km <= ${n}::numeric`);
  juntar(f.precoMin, n => `preco_ate >= ${n}::numeric`); juntar(f.precoMax, n => `preco <= ${n}::numeric`);
  juntar(f.valorMin, n => `valor >= ${n}::numeric`); juntar(f.valorMax, n => `valor <= ${n}::numeric`);
  return { onde: c.join(' and '), valores };
}

/** Uma página das ativas, da mais recente para a mais antiga. O id desempata, para nenhuma aparecer em duas páginas. */
export async function listarConsultas(db: Db, contaId: string, filtro: FiltroLista, f: Fatia): Promise<{ consultas: Consulta[]; total: number }> {
  const { onde, valores } = filtrarAtivas(contaId, filtro), n1 = valores.length + 1;
  const [linhas, n] = await Promise.all([
    db.query(`select ${COLUNAS}, ${NO_QUADRO} from consulta where ${onde} order by feita_em desc, id limit $${n1} offset $${n1 + 1}`, [...valores, f.porPagina, saltar(f)]),
    db.query(`select count(*)::int n from consulta where ${onde}`, valores),
  ]);
  return { total: n.rows[0].n, consultas: linhas.rows.map(tratar) };
}
/** Quantas ativas há de cada tipo, no total e em cada escolha, só entre as que cumprem os filtros. */
export async function contarConsultas(db: Db, contaId: string, filtro: FiltroAvancado = {}): Promise<Pick<ResumoConsultas, 'tipos' | 'canceladas'>> {
  const { onde, valores } = filtrarAtivas(contaId, filtro);
  const [tipos, n] = await Promise.all([
    db.query(`select tipo_lista tipo, count(*)::int total, ${VER.map(v => `(count(*) filter (where ${SERVE[v]}))::int "${v}"`).join(', ')} from consulta where ${onde} group by tipo_lista`, valores),
    db.query('select count(*)::int n from consulta where conta_id = $1 and cancelada_em is not null', [contaId]),
  ]);
  return { tipos: tipos.rows, canceladas: n.rows[0].n };
}
/** Os carros das últimas consultas, do mais recente para o mais antigo, com repetidos. */
export async function ultimosCarros(db: Db, contaId: string, quantas: number): Promise<ResumoConsultas['carros']> {
  return (await db.query(`select c->>'marca' marca, c->>'modelo' modelo, (c->>'ano')::int ano
    from (select pedido, feita_em, id from consulta where conta_id = $1 and cancelada_em is null order by feita_em desc, id limit $2) x,
      jsonb_array_elements(coalesce(x.pedido->'modelos', jsonb_build_array(x.pedido->'entrada'))) with ordinality t(c, n)
    where c->>'marca' is not null and c->>'modelo' is not null order by x.feita_em desc, x.id, t.n`, [contaId, quantas])).rows;
}
/** Cada palavra tem de ser o início de uma palavra da consulta. Primeiro as que têm no nome tudo o que se escreveu. Sem palavras, são as últimas. "palavras" já só tem letras sem acentos e algarismos. */
export async function procurarConsultas(db: Db, contaId: string, palavras: string[], quantas: number): Promise<{ consultas: Consulta[]; total: number }> {
  const { rows } = await db.query(`select ${COLUNAS}, count(*) over ()::int total from consulta where conta_id = $1 and cancelada_em is null and procura like all($2::text[])
    order by split_part(procura, '|', 1) like $3 desc, feita_em desc, id limit $4`, [contaId, palavras.map(p => `% ${p}%`), `% ${palavras.join(' ')}%`, quantas]);
  return { consultas: rows.map(tratar), total: rows[0]?.total ?? 0 };
}
export async function listarCanceladas(db: Db, contaId: string, f: Fatia): Promise<{ consultas: ConsultaCancelada[]; total: number }> {
  const filtro = 'conta_id = $1 and cancelada_em is not null';
  const [linhas, n] = await Promise.all([
    db.query(`select id, numero, nome, pedido, feita_em, cancelada_em from consulta where ${filtro} order by cancelada_em desc, id limit $2 offset $3`, [contaId, f.porPagina, saltar(f)]),
    db.query(`select count(*)::int n from consulta where ${filtro}`, [contaId]),
  ]);
  return { total: n.rows[0].n, consultas: linhas.rows.map(({ pedido: p, ...l }: any) => ({
    id: l.id, numero: l.numero, nome: l.nome, tipo: p.tipo ?? 'avaliacao', operacao: p.contas?.operacao ?? p.entrada?.operacao ?? null,
    carros: (p.modelos ?? [p.entrada]).map((m: any) => ({ marca: m.marca, modelo: m.modelo, ano: m.ano ?? null, ...(m.anoMin && { anoMin: m.anoMin }), ...(m.anoMax && { anoMax: m.anoMax }) })), feitaEm: new Date(l.feita_em).toISOString(), canceladaEm: new Date(l.cancelada_em).toISOString(),
  })) };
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
export async function obterConsulta(db: Db, { contaId, daLoja, noChat }: QuemAbre, id: string): Promise<{ consulta: ConsultaVista; comContas: boolean; propria: boolean } | null> {
  const l = (await db.query(`select ${COLUNAS}, visto, coalesce(conta_id = $1 or loja_id = $3::uuid, false) or coalesce(chat.com_contas, false) com_contas, conta_id = $1 propria ${COM_ACESSO} and cancelada_em is null`, [contaId, id, daLoja, noChat])).rows[0];
  return l ? { consulta: { ...tratar(l), visto: l.visto }, comContas: l.com_contas, propria: l.propria } : null;
}

/** Se está cancelada, e se foi esta conta que a fez. Null se estiver ativa, não existir ou esta conta não a pudesse abrir. */
export async function obterCancelada(db: Db, { contaId, daLoja, noChat }: QuemAbre, id: string): Promise<{ propria: boolean } | null> {
  return (await db.query(`select conta_id = $1 propria ${COM_ACESSO} and cancelada_em is not null`, [contaId, id, daLoja, noChat])).rows[0] ?? null;
}

/** As consultas feitas na loja, com quem as fez. O que cada um fez antes de entrar não vem. */
export async function listarConsultasLoja(db: Db, lojaId: string, colaborador: string | undefined, f: Fatia): Promise<{ consultas: ConsultaLoja[]; total: number }> {
  const filtro = 'q.loja_id = $1 and q.cancelada_em is null and ($2::uuid is null or q.conta_id = $2::uuid)', valores = [lojaId, colaborador ?? null];
  const [linhas, n] = await Promise.all([
    db.query(`select q.id, q.numero, q.nome, q.pedido, q.resultado, q.feita_em, q.partilhada_em, (select a.solicitacao_id from atendimento a where a.id = q.atendimento_id) simula, c.id autor_id, c.nome autor, p.estado, qc.nome passo from consulta q join conta c on c.id = q.conta_id left join processo p on p.consulta_id = q.id ${COM_COLUNA} where ${filtro} order by q.feita_em desc, q.id limit $3 offset $4`, [...valores, f.porPagina, saltar(f)]),
    db.query(`select count(*)::int n from consulta q where ${filtro}`, valores),
  ]);
  return { total: n.rows[0].n, consultas: linhas.rows.map((l: any) => ({ ...tratar(l), autor: { id: l.autor_id, nome: l.autor } })) };
}

/** O que faz de duas consultas do mesmo dia a mesma: 1 resultado, 1 linha. */
function identidade(p: PedidoConsulta): object {
  // Na calculadora cada valor que muda refaz as contas: conta o carro, e ficam as últimas contas.
  if (p.tipo === 'calculadora') { const { marca, modelo, ano, km, combustivel, caixa, anoMin, anoMax, kmMin, kmMax } = p.entrada; return { tipo: p.tipo, carro: { marca, modelo, ano, km, combustivel, caixa, anoMin, anoMax, kmMin, kmMax } }; }
  // Comparar A com B é o mesmo que comparar B com A.
  if (p.tipo === 'comparacao') return { tipo: p.tipo, modelos: p.modelos.map(m => JSON.stringify(m)).sort() };
  if (p.tipo === 'anuncio') return { tipo: p.tipo, entrada: p.entrada, link: p.link };
  return { entrada: p.entrada, contas: p.contas };
}

/** O número é ao acaso: se já existir, o banco recusa. */
export const numeroRepetido = (e: any) => e?.code === '23505' && e.constraint === 'consulta_numero';

/** Ficam todas. Repetir a mesma consulta no mesmo dia atualiza a que já existe, com o mesmo número e nome; noutro dia é outra, para não se perder o que se viu antes. A que responde a um cliente nunca se junta a outra: as propostas dela são só para ele. */
export async function guardarConsulta(db: Db, { contaId, lojaId }: { contaId: string; lojaId: string | null }, p: PedidoConsulta, r: ResultadoConsulta, visto: VistoConsulta, dia: string, { interesse = null, solicitacao = null }: Pick<NovaConsulta, 'interesse' | 'solicitacao'> = {}): Promise<Consulta> {
  return tratar((await db.query(`insert into consulta (conta_id, pedido, resultado, chave, visto, loja_id, intencao, prazo) values ($1, $2::jsonb, $3::jsonb, md5($4::jsonb::text) || ':' || $6::text, $5::jsonb, $7, $8, $9)
    on conflict (conta_id, chave) do update set pedido = excluded.pedido, resultado = excluded.resultado, visto = excluded.visto, loja_id = excluded.loja_id, feita_em = now(),
      intencao = coalesce(excluded.intencao, consulta.intencao), prazo = case when excluded.intencao is null then consulta.prazo else excluded.prazo end
    returning ${COLUNAS}`, [contaId, JSON.stringify(p), JSON.stringify(r), JSON.stringify({ ...identidade(p), ...(solicitacao && { solicitacao }) }), JSON.stringify(visto), dia, lojaId, interesse?.intencao ?? null, interesse?.prazo ?? null])).rows[0]);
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

/** Só numa compra ou venda desta conta, e que esteja ativa. */
export async function mudarInteresse(db: Db, contaId: string, id: string, i: Interesse): Promise<Consulta | null> {
  const l = (await db.query(`update consulta set intencao = $3, prazo = $4 where conta_id = $1 and id = $2 and cancelada_em is null and coalesce(pedido->>'tipo', 'avaliacao') = 'avaliacao' returning ${COLUNAS}`, [contaId, id, i.intencao, i.prazo])).rows[0];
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
/** A loja em que alguém com estas funções a abre, sem contar com quem a fez. */
export async function lojaQueVe(db: Db, id: string, funcoes: TipoConta[]): Promise<string | null> {
  return (await db.query(`select d.nome_stand from consulta c join loja l on l.id = c.loja_id join conta d on d.id = l.dono_id where c.id = $1
    and exists (select 1 from conta p where p.loja_id = l.id and p.id <> c.conta_id and p.suspensa_em is null and p.tipo = any($2::text[]))`, [id, funcoes])).rows[0]?.nome_stand ?? null;
}

/** Só se for desta conta. Partilhar outra vez não muda a data. */
export async function marcarPartilhada(db: Db, contaId: string, id: string): Promise<Consulta | null> {
  const l = (await db.query(`update consulta set partilhada_em = coalesce(partilhada_em, now()) where conta_id = $1 and id = $2 and cancelada_em is null returning ${COLUNAS}`, [contaId, id])).rows[0];
  return l ? tratar(l) : null;
}
