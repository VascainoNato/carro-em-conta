import { ANUNCIOS_DO_PERFIL, margemKm, PROXIMOS } from '../config/regras.ts';
import { CONTINENTE, ILHAS, MINIMO_NA_ZONA, PORTUGAL } from '../config/zona.ts';
import { separarVersao } from '../config/versoes.ts';
import type { Db } from '../types/db.types.ts';
import type { ModeloProximo } from '../types/avaliacao.types.ts';
import type { CarroDoPerfil, DistanciaDistrito, FiltroMercado, PontoAno, PontoDia, PontoKm, PrecosMercado, SaidasMercado, VeiculoBruto } from '../types/mercado.types.ts';
import type { DiaSeguido } from '../types/zona.types.ts';

type Campo = keyof FiltroMercado;

/** Monta o filtro com parâmetros. "sem" tira um campo, para comparar anos ou km entre si. "p" são os parâmetros que já lá estão. */
export function filtrar(f: Omit<FiltroMercado, 'marca'> & { marca: string | null }, sem: Campo[] = [], p: unknown[] = []) {
  const c: string[] = [];
  if (f.marca !== null) { p.push(f.marca); c.push(`lower(a.marca) = lower($${p.length})`); }
  const juntar = (campo: Campo, sql: (n: string) => string) => {
    const v = f[campo];
    if (v === undefined || v === null || sem.includes(campo)) return;
    p.push(v); c.push(sql(`$${p.length}`));
  };
  if (f.modelo !== null) {
    const { modelo, variante } = separarVersao(f.modelo);
    p.push(modelo); c.push(`a.modelo = lower($${p.length})`);
    if (variante) { p.push(variante); c.push(`a.variante = $${p.length}`); }
  }
  juntar('ano', n => `a.ano = ${n}`);
  juntar('anoMin', n => `a.ano >= ${n}`);
  juntar('anoMax', n => `a.ano <= ${n}`);
  if (typeof f.km === 'number' && !sem.includes('km')) { const m = margemKm(f.km); p.push(Math.max(0, Math.round(f.km - m)), Math.round(f.km + m)); c.push(`a.km between $${p.length - 1} and $${p.length}`); }
  juntar('kmMin', n => `a.km >= ${n}`);
  juntar('kmMax', n => `a.km <= ${n}`);
  juntar('combustivel', n => `a.combustivel = ${n}`);
  juntar('caixa', n => `a.caixa = ${n}`);
  juntar('versao', n => `starts_with(a.versao, ${n})`);
  return { onde: c.join(' and ') || 'true', p };
}

/** O mesmo carro publicado noutro site conta uma só vez. Quem conta fica marcado no fim de cada recolha (ver marcarRepetidos). */
const UNICO = 'a.principal', UNICO_NO_ESTADO = 'a.principal_estado';
const MEDIANA = 'round(percentile_cont(0.5) within group (order by a.preco_atual))::int';
/** Data da primeira recolha de cada fonte: quem já lá estava tem data de início desconhecida. */
const INICIO = '(select min(e.data) from execucao e where e.fonte_id = a.fonte_id)';

export async function precosAtivos(db: Db, f: FiltroMercado): Promise<PrecosMercado> {
  const { onde, p } = filtrar(f);
  return (await db.query(`select count(*)::int anuncios, ${MEDIANA} mediana,
      round(percentile_cont(0.25) within group (order by a.preco_atual))::int de,
      round(percentile_cont(0.75) within group (order by a.preco_atual))::int ate,
      count(*) filter (where a.preco_atual < a.preco_inicial)::int baixaram,
      (select count(distinct data)::int from execucao where estado = 'completa') dias,
      coalesce(array_agg(a.preco_atual order by a.preco_atual), '{}') precos
    from anuncio a where a.estado = 'ativo' and ${onde} and ${UNICO_NO_ESTADO}`, p)).rows[0];
}

export async function saidasDoMercado(db: Db, f: FiltroMercado): Promise<SaidasMercado> {
  const { onde, p } = filtrar(f);
  return (await db.query(`select count(*)::int saidas, round(percentile_cont(0.5) within group (order by a.encerrado_em - a.primeira_vez))::int dias
    from anuncio a where a.estado = 'encerrado' and ${onde} and a.primeira_vez > ${INICIO} and ${UNICO_NO_ESTADO}`, p)).rows[0];
}

export async function ultimaRecolha(db: Db): Promise<string | null> {
  return (await db.query(`select max(data)::text data from execucao where estado = 'completa'`)).rows[0].data;
}

/** Mediana em cada dia de recolha, com o preço que cada anúncio tinha nesse dia. */
export async function medianaPorDia(db: Db, f: FiltroMercado, dias: number): Promise<PontoDia[]> {
  const { onde, p } = filtrar(f);
  return (await db.query(`with dia as (
      select distinct data from execucao where estado = 'completa' and data > (select max(data) from execucao) - $${p.length + 1}::int),
    carro as (select a.id, a.primeira_vez, a.ultima_vez from anuncio a where ${onde} and ${UNICO})
    select d.data::text, round(percentile_cont(0.5) within group (order by h.preco))::int mediana, count(*)::int anuncios
    from dia d join carro c on d.data between c.primeira_vez and c.ultima_vez
      cross join lateral (select preco from historico_preco h where h.anuncio_id = c.id and h.data <= d.data order by h.data desc limit 1) h
    group by d.data order by d.data`, [...p, dias])).rows;
}

/** Se o anúncio é da zona. Os parâmetros são o nome dela e as ilhas. */
const NA_ZONA = (zona: string, ilhas: string) => `case when ${zona}::text = '${PORTUGAL}' then true when ${zona}::text = '${CONTINENTE}' then a.distrito <> all(${ilhas}::text[]) else a.distrito = ${zona}::text end`;
/**
 * O preço mediano e quantos anúncios havia em cada dia, também nos dias sem nenhum. Um anúncio ainda ativo conta até hoje: se a recolha de um site falhar, os dele não desaparecem nesse dia.
 * "mesmasFontes" deixa de fora os sites que se começaram a recolher a meio, que fariam parecer que há mais anúncios.
 */
export async function seguirPorDia(db: Db, f: FiltroMercado, { zona = PORTUGAL, dias, desde = null, mesmasFontes = false }: { zona?: string; dias: number; /** Só deste dia em diante. */ desde?: string | null; mesmasFontes?: boolean }): Promise<DiaSeguido[]> {
  const { onde, p } = filtrar(f), n = p.length;
  return (await db.query(`with dia as (select distinct data from execucao where estado = 'completa' and data > (select max(data) from execucao where estado = 'completa') - $${n + 1}::int and ($${n + 2}::date is null or data >= $${n + 2}::date)),
    carro as (select a.id, a.estado, a.primeira_vez, a.ultima_vez from anuncio a where ${onde} and ${UNICO} and ${NA_ZONA(`$${n + 3}`, `$${n + 4}`)} and (not $${n + 5}::boolean or ${INICIO} <= (select min(data) from dia)))
    select d.data::text dia, case when count(h.preco) >= $${n + 6}::int then round(percentile_cont(0.5) within group (order by h.preco))::int end mediana, count(h.preco)::int anuncios
    from dia d left join carro c on d.data >= c.primeira_vez and (c.estado = 'ativo' or d.data <= c.ultima_vez)
      left join lateral (select preco from historico_preco h where h.anuncio_id = c.id and h.data <= d.data order by h.data desc limit 1) h on true
    group by d.data order by d.data`, [...p, dias, desde, zona, ILHAS, mesmasFontes, MINIMO_NA_ZONA])).rows;
}

export async function medianaPorAno(db: Db, f: FiltroMercado): Promise<PontoAno[]> {
  const { onde, p } = filtrar(f, ['ano', 'anoMin', 'anoMax']);
  return (await db.query(`select a.ano, ${MEDIANA} mediana, count(*)::int anuncios
    from anuncio a where a.estado = 'ativo' and a.ano is not null and ${onde} and ${UNICO_NO_ESTADO} group by a.ano order by a.ano`, p)).rows;
}

export async function medianaPorKm(db: Db, f: FiltroMercado, faixas: number[]): Promise<PontoKm[]> {
  const { onde, p } = filtrar(f, ['km', 'kmMin', 'kmMax']);
  const n = `$${p.length + 1}::int[]`;
  return (await db.query(`select (${n})[i] de, (${n})[i + 1] ate, mediana, anuncios from (
      select width_bucket(a.km, ${n}) i, ${MEDIANA} mediana, count(*)::int anuncios
      from anuncio a where a.estado = 'ativo' and a.km is not null and ${onde} and ${UNICO_NO_ESTADO} group by 1) x order by i`, [...p, faixas])).rows;
}

const COLUNAS = `a.id::text, a.modelo, a.variante, a.versao, a.ano, a.km, a.combustivel, a.caixa, a.preco_atual preco, a.preco_inicial,
      a.ultima_vez - a.primeira_vez dias, a.primeira_vez = ${INICIO} desde_o_inicio, f.nome fonte, a.url, a.distrito, count(*) over ()::int total`;

/** Todos os que estão à venda entre dois anos, com km conhecidos, para escolher os mais parecidos. */
export async function veiculosEntreAnos(db: Db, f: FiltroMercado, anoMin: number, anoMax: number): Promise<VeiculoBruto[]> {
  const { onde, p } = filtrar(f);
  return (await db.query(`select ${COLUNAS} from anuncio a join fonte f on f.id = a.fonte_id
    where a.estado = 'ativo' and a.km is not null and ${onde} and a.ano between $${p.length + 1} and $${p.length + 2} and ${UNICO_NO_ESTADO}`, [...p, anoMin, anoMax])).rows;
}

/** Os anúncios que apareceram e correspondem a um aviso, do mais recente para o mais antigo. Os que já lá estavam na primeira recolha não são novos. */
export async function anunciosNovos(db: Db, f: FiltroMercado, { zona, precoMax, depoisDe = 0, desde = null, limite }: { zona: string; precoMax: number | null; /** Só os registados depois deste anúncio. */ depoisDe?: number; /** Só os vistos pela primeira vez neste dia ou depois. */ desde?: string | null; limite: number }): Promise<VeiculoBruto[]> {
  const { onde, p } = filtrar(f), n = p.length;
  return (await db.query(`select ${COLUNAS} from anuncio a join fonte f on f.id = a.fonte_id
    where a.estado = 'ativo' and ${onde} and ${UNICO_NO_ESTADO} and a.primeira_vez > ${INICIO} and a.id > $${n + 1}::bigint and ($${n + 2}::date is null or a.primeira_vez >= $${n + 2}::date) and ($${n + 3}::int is null or a.preco_atual <= $${n + 3}::int)
      and ${NA_ZONA(`$${n + 4}`, `$${n + 5}`)}
    order by a.id desc limit $${n + 6}`, [...p, depoisDe, desde, precoMax, zona, ILHAS, limite])).rows;
}

type Contagens = { no_distrito: number; sem_distrito: number };

/** Uma só consulta para tudo: com distâncias, os do distrito vêm primeiro e os de fora a seguir, do mais perto para o mais longe. */
export async function veiculosAtivos(db: Db, f: FiltroMercado, limite: number, salto: number, distancias: DistanciaDistrito[] = []): Promise<(VeiculoBruto & Contagens)[]> {
  const { onde, p } = filtrar(f);
  const n = p.length;
  return (await db.query(`select ${COLUNAS}, (count(*) filter (where z.km = 0) over ())::int no_distrito, (count(*) filter (where a.distrito is null) over ())::int sem_distrito
    from anuncio a join fonte f on f.id = a.fonte_id left join unnest($${n + 3}::text[], $${n + 4}::int[]) z(distrito, km) on z.distrito = a.distrito
    where a.estado = 'ativo' and ${onde} and ${UNICO_NO_ESTADO}
    order by z.km nulls last, a.preco_atual, a.id limit $${n + 1} offset $${n + 2}`, [...p, limite, salto, distancias.map(d => d.distrito), distancias.map(d => d.km)])).rows;
}

/** O preço do meio de cada modelo em cada ano, só com anúncios suficientes. */
export async function precosDosModelos(db: Db): Promise<ModeloProximo[]> {
  return (await db.query(`select a.marca, a.modelo, a.ano, ${MEDIANA} mediana, round(percentile_cont(0.5) within group (order by a.km))::int km, count(*)::int anuncios
    from anuncio a where a.estado = 'ativo' and a.ano is not null and a.marca is not null and a.modelo is not null and a.modelo <> 'versao nao indicada' and ${UNICO_NO_ESTADO}
    group by a.marca, a.modelo, a.ano having count(*) >= $1`, [PROXIMOS.minimo])).rows;
}

/** O que se sabe de cada carro à venda, para descrever o modelo. */
export async function carrosDoModelo(db: Db, f: FiltroMercado): Promise<CarroDoPerfil[]> {
  const { onde, p } = filtrar(f);
  return (await db.query(`select a.ano, a.km, a.preco_atual preco, a.combustivel, a.caixa, a.distrito from anuncio a
    where a.estado = 'ativo' and ${onde} and ${UNICO_NO_ESTADO} order by a.ultima_vez desc, a.id desc limit $${p.length + 1}`, [...p, ANUNCIOS_DO_PERFIL])).rows;
}
