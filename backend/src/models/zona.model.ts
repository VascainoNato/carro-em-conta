import { MINIMO_SAIDAS, MINIMO_ANUNCIOS } from '../config/regras.ts';
import { CONTINENTE, ILHAS, JANELAS, MINIMO_NA_ZONA, PORTUGAL } from '../config/zona.ts';
import type { Db } from '../types/db.types.ts';
import type { AvisoMercado, CriteriosAviso, DiaSeguido, FiltroZona, Historico, Janela, LinhaZona, OfertaZona } from '../types/zona.types.ts';
import { filtrar } from './mercado.model.ts';

const COLUNAS = 'marca, modelo, anuncios, mediana, antes, saidas, dias_sair, parado';
/**
 * As contas por modelo em cada zona, para cada janela. "zonas" diz em que zonas conta cada anúncio e "onde" que anúncios entram.
 * Só conta como saída quem apareceu depois do início da recolha: dos outros não se sabe quando foram publicados.
 */
const contas = (zonas: string, onde: string, n: number) => `with inicio as (select fonte_id, min(data) data from execucao group by 1), fim as (select max(data) d from execucao where estado = 'completa'),
    a as materialized (select a.id, a.marca, a.modelo, a.estado, a.preco_atual, a.primeira_vez, a.ultima_vez, a.encerrado_em, a.principal, a.principal_estado, a.primeira_vez > i.data conhecido, z.zona
      from anuncio a join inicio i on i.fonte_id = a.fonte_id cross join lateral (${zonas}) z
      where a.marca is not null and a.modelo is not null and a.modelo <> 'versao nao indicada' and ${onde}),
    ativos as (select zona, marca, modelo, count(*)::int anuncios, round(percentile_cont(0.5) within group (order by preco_atual))::int mediana,
        floor(percentile_cont(0.5) within group (order by ultima_vez - primeira_vez))::int parado
      from a where estado = 'ativo' and principal_estado group by 1, 2, 3),
    saidas as (select a.zona, a.marca, a.modelo, j.dias, count(*)::int saidas, round(percentile_cont(0.5) within group (order by a.encerrado_em - a.primeira_vez))::int dias_sair
      from a cross join fim cross join unnest($${n + 1}::int[]) j(dias) where a.estado = 'encerrado' and a.principal_estado and a.conhecido and a.encerrado_em > fim.d - j.dias group by 1, 2, 3, 4),
    antes as (select a.zona, a.marca, a.modelo, j.dias, round(percentile_cont(0.5) within group (order by h.preco))::int mediana
      from a cross join fim cross join unnest($${n + 1}::int[]) j(dias)
        cross join lateral (select preco from historico_preco h where h.anuncio_id = a.id and h.data <= fim.d - (j.dias - 1) order by h.data desc limit 1) h
      where a.principal and a.primeira_vez <= fim.d - (j.dias - 1) and a.ultima_vez >= fim.d - (j.dias - 1) group by 1, 2, 3, 4 having count(*) >= $${n + 2}::int),
    contas as (select m.zona, m.dias, m.marca, m.modelo, coalesce(v.anuncios, 0) anuncios, case when v.anuncios >= $${n + 3}::int then v.mediana end mediana, n.mediana antes, coalesce(s.saidas, 0) saidas, case when s.saidas >= $${n + 4}::int then s.dias_sair end dias_sair, v.parado
      from (select zona, marca, modelo, j.dias from ativos cross join unnest($${n + 1}::int[]) j(dias) union select zona, marca, modelo, dias from saidas) m
        left join ativos v using (zona, marca, modelo) left join saidas s using (zona, marca, modelo, dias) left join antes n using (zona, marca, modelo, dias))`;
const minimos = (janelas: readonly Janela[]) => [[...janelas], MINIMO_ANUNCIOS, MINIMO_NA_ZONA, MINIMO_SAIDAS];

/** As contas do ecrã Mercado sem filtros, feitas no fim de cada recolha: por distrito, no Continente e em Portugal inteiro. */
export async function refazerZonas(db: Db) {
  await db.query('delete from mercado_zona');
  await db.query(`${contas('select a.distrito zona where a.distrito is not null union all select $1 where a.distrito <> all($2::text[]) union all select $3', 'true', 3)}
    insert into mercado_zona (zona, dias, ${COLUNAS}) select zona, dias, ${COLUNAS} from contas`, [CONTINENTE, ILHAS, PORTUGAL, ...minimos(JANELAS)]);
}
const NA_ZONA = (zona: string, n: number) => (zona === PORTUGAL ? '$1::text is not null' : zona === CONTINENTE ? `a.distrito <> all($${n}::text[])` : 'a.distrito = $1');
const LINHA = 'marca, modelo, anuncios, mediana, antes, saidas, dias_sair "diasSair", parado';
/** As mesmas contas, feitas na hora, só com os anúncios que cumprem os filtros. O preço é o último de cada anúncio. */
export async function linhasFiltradas(db: Db, zona: string, dias: Janela, { precoMin, precoMax, ...f }: FiltroZona): Promise<LinhaZona[]> {
  const p: unknown[] = [zona, ...(zona === CONTINENTE ? [ILHAS] : [])], onde = [NA_ZONA(zona, 2), filtrar({ ...f, marca: f.marca ?? null, modelo: f.modelo ?? null }, [], p).onde];
  if (precoMin != null) { p.push(precoMin); onde.push(`a.preco_atual >= $${p.length}`); }
  if (precoMax != null) { p.push(precoMax); onde.push(`a.preco_atual <= $${p.length}`); }
  return (await db.query(`${contas('select $1::text zona', onde.join(' and '), p.length)} select ${LINHA} from contas`, [...p, ...minimos([dias])])).rows;
}
export async function linhasDaZona(db: Db, zona: string, dias: Janela): Promise<LinhaZona[]> {
  return (await db.query(`select ${LINHA} from mercado_zona where zona = $1 and dias = $2`, [zona, dias])).rows;
}
/** Quantos anúncios de um modelo há em cada zona, pela ordem pedida. Uma zona sem nenhum vem a zero. */
export async function ofertaDoModelo(db: Db, zonas: string[], { marca, modelo }: { marca: string; modelo: string }): Promise<OfertaZona[]> {
  return (await db.query(`select z.zona, coalesce(m.anuncios, 0) anuncios, m.mediana from unnest($1::text[]) with ordinality z(zona, i)
    left join mercado_zona m on m.zona = z.zona and m.dias = $2 and lower(m.marca) = lower($3) and m.modelo = lower($4) order by z.i`, [zonas, JANELAS[0], marca, modelo])).rows;
}
export async function lerHistorico(db: Db): Promise<Historico> {
  return (await db.query(`select min(data)::text inicio, max(data)::text fim from execucao where estado = 'completa'`)).rows[0];
}
/** O distrito do stand, e não o de quem lá trabalha. */
export async function distritoDaLoja(db: Db, loja: string): Promise<string> {
  return (await db.query('select m.zona from loja l join conta c on c.id = l.dono_id join concelho m on m.codigo = c.concelho_codigo where l.id = $1', [loja])).rows[0].zona;
}

const LER = `select id, zona, marca, modelo, ano_min "anoMin", ano_max "anoMax", km_max "kmMax", preco_max "precoMax", combustivel, caixa, criado_em "criadoEm" from mercado_aviso`;
type LinhaAviso = Omit<AvisoMercado, 'novos'>;
const tratar = (l: any): LinhaAviso => ({ ...l, criadoEm: new Date(l.criadoEm).toISOString() });
export async function listarAvisos(db: Db, conta: string): Promise<LinhaAviso[]> { return (await db.query(`${LER} where conta_id = $1 order by criado_em desc, id`, [conta])).rows.map(tratar); }
export async function obterAviso(db: Db, conta: string, id: string): Promise<LinhaAviso | null> { const l = (await db.query(`${LER} where conta_id = $1 and id = $2`, [conta, id])).rows[0]; return l ? tratar(l) : null; }
/** Só interessa o que aparecer daqui para a frente. Tranca a conta, para dois pedidos ao mesmo tempo não passarem do máximo. */
export async function avisoPorConfirmar(db: Db, id: string): Promise<{ email: string; aviso: LinhaAviso } | null> {
  const l = (await db.query(`select a.*, c.email from (${LER}) a join mercado_aviso m on m.id = a.id join conta c on c.id = m.conta_id where a.id = $1`, [id])).rows[0];
  if (!l) return null;
  const { email, ...a } = l;
  return { email, aviso: tratar(a) };
}
export async function gravarAviso(db: Db, conta: string, c: CriteriosAviso, maximo: number): Promise<string | null> {
  await db.query('select 1 from conta where id = $1 for update', [conta]);
  return (await db.query(`insert into mercado_aviso (conta_id, zona, marca, modelo, ano_min, ano_max, km_max, preco_max, combustivel, caixa, ultimo_anuncio)
    select $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, coalesce((select max(id) from anuncio), 0) where (select count(*) from mercado_aviso where conta_id = $1) < $11::int returning id`,
  [conta, c.zona, c.marca, c.modelo, c.anoMin, c.anoMax, c.kmMax, c.precoMax, c.combustivel ?? null, c.caixa ?? null, maximo])).rows[0]?.id ?? null;
}
export async function removerAviso(db: Db, conta: string, id: string): Promise<boolean> { return (await db.query('delete from mercado_aviso where conta_id = $1 and id = $2 returning id', [conta, id])).rows.length > 0; }

export interface AvisoPorVer extends LinhaAviso { conta: string; /** Null num particular. */ loja: string | null; ultimo: number }
/** Os de quem ainda pode ver o mercado e ainda não foi avisado hoje. */
export async function avisosPorVer(db: Db, funcoes: string[], dia: string): Promise<AvisoPorVer[]> {
  return (await db.query(`select a.*, c.loja_id loja, m.conta_id conta, m.ultimo_anuncio::float8 ultimo from (${LER}) a join mercado_aviso m on m.id = a.id join conta c on c.id = m.conta_id
    where c.suspensa_em is null and c.tipo = any($1::text[]) and m.avisado_em is distinct from $2::date order by m.criado_em, m.id`, [funcoes, dia])).rows.map(l => ({ ...l, ...tratar(l) }));
}
/** Falso se outro processo já o fez hoje. */
export async function marcarAvisado(db: Db, id: string, ultimo: number, dia: string): Promise<boolean> {
  return (await db.query('update mercado_aviso set ultimo_anuncio = $2, avisado_em = $3::date where id = $1 and avisado_em is distinct from $3::date returning id', [id, ultimo, dia])).rows.length > 0;
}

/** Todos os que alguém segue, e o último dia já guardado de cada um. */
export async function avisosPorMedir(db: Db, funcoes: string[]): Promise<(LinhaAviso & { medidoEm: string | null })[]> {
  return (await db.query(`select a.*, (select max(dia)::text from mercado_valor v where v.aviso_id = a.id) "medidoEm" from (${LER}) a join mercado_aviso m on m.id = a.id join conta c on c.id = m.conta_id
    where c.suspensa_em is null and c.tipo = any($1::text[]) order by a.id`, [funcoes])).rows.map(l => ({ ...tratar(l), medidoEm: l.medidoEm }));
}
/** Medir outra vez o mesmo dia fica com o último valor. Se o aviso já foi eliminado, não grava nada. */
export async function gravarEvolucao(db: Db, aviso: string, dias: DiaSeguido[]) {
  await db.query(`insert into mercado_valor (aviso_id, dia, mediana, anuncios) select m.id, x.* from mercado_aviso m, unnest($2::date[], $3::int[], $4::int[]) x where m.id = $1
    on conflict (aviso_id, dia) do update set mediana = excluded.mediana, anuncios = excluded.anuncios`, [aviso, dias.map(d => d.dia), dias.map(d => d.mediana), dias.map(d => d.anuncios)]);
}
export async function lerEvolucao(db: Db, aviso: string, desde: string): Promise<DiaSeguido[]> {
  return (await db.query('select dia::text, mediana, anuncios from mercado_valor where aviso_id = $1 and dia >= $2::date order by mercado_valor.dia', [aviso, desde])).rows;
}

export async function lerResumo(db: Db, conta: string): Promise<boolean> { return (await db.query('select resumo_semanal r from conta where id = $1', [conta])).rows[0].r; }
export async function gravarResumo(db: Db, conta: string, r: boolean) { await db.query('update conta set resumo_semanal = $2 where id = $1', [conta, r]); }
/** Quem quer o resumo e ainda não o recebeu hoje, por loja. */
export async function lojasPorResumir(db: Db, funcoes: string[], dia: string): Promise<string[]> {
  return (await db.query('select distinct loja_id id from conta where loja_id is not null and suspensa_em is null and tipo = any($1::text[]) and resumo_semanal and resumo_em is distinct from $2::date', [funcoes, dia])).rows.map(l => l.id);
}
/** Marca e diz quem recebe: correr outra vez no mesmo dia não repete. */
export async function marcarResumidas(db: Db, loja: string, funcoes: string[], dia: string): Promise<string[]> {
  return (await db.query('update conta set resumo_em = $3::date where loja_id = $1 and suspensa_em is null and tipo = any($2::text[]) and resumo_semanal and resumo_em is distinct from $3::date returning id', [loja, funcoes, dia])).rows.map(l => l.id);
}
