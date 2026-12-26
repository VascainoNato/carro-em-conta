import { separarVersao } from '../config/versoes.ts';
import type { Db } from '../types/db.types.ts';
import type { DistanciaDistrito, FiltroMercado, PontoAno, PontoDia, PontoKm, PrecosMercado, SaidasMercado, VeiculoBruto } from '../types/mercado.types.ts';

type Campo = keyof FiltroMercado;

/** Monta o filtro com parâmetros. "sem" tira um campo, para comparar anos ou km entre si. */
function filtrar(f: FiltroMercado, sem: Campo[] = []) {
  const { modelo, variante } = separarVersao(f.modelo);
  const p: unknown[] = [f.marca, modelo];
  const c = ['lower(a.marca) = lower($1)', 'a.modelo = lower($2)'];
  const juntar = (campo: Campo, sql: (n: string) => string) => {
    const v = f[campo];
    if (v === undefined || v === null || sem.includes(campo)) return;
    p.push(v); c.push(sql(`$${p.length}`));
  };
  if (variante) { p.push(variante); c.push(`a.variante = $${p.length}`); }
  juntar('ano', n => `a.ano = ${n}`);
  juntar('kmMin', n => `a.km >= ${n}`);
  juntar('kmMax', n => `a.km <= ${n}`);
  juntar('combustivel', n => `a.combustivel = ${n}`);
  juntar('caixa', n => `a.caixa = ${n}`);
  juntar('versao', n => `starts_with(a.versao, ${n})`);
  return { onde: c.join(' and '), p };
}

/** O mesmo carro publicado noutro site conta uma só vez, mesmo que os dois anúncios venham da mesma fonte. */
const unico = (estado?: string) => `not exists (select 1 from anuncio b where b.chave = a.chave and (b.fonte_id, b.id) < (a.fonte_id, a.id)${estado ? ` and b.estado = '${estado}'` : ''})`;
const MEDIANA = 'round(percentile_cont(0.5) within group (order by a.preco_atual))::int';
/** Data da primeira recolha de cada fonte: quem já lá estava tem data de início desconhecida. */
const INICIO = '(select min(e.data) from execucao e where e.fonte_id = a.fonte_id)';

export async function precosAtivos(db: Db, f: FiltroMercado): Promise<PrecosMercado> {
  const { onde, p } = filtrar(f);
  return (await db.query(`select count(*)::int anuncios, ${MEDIANA} mediana,
      round(percentile_cont(0.25) within group (order by a.preco_atual))::int de,
      round(percentile_cont(0.75) within group (order by a.preco_atual))::int ate,
      count(*) filter (where a.preco_atual < a.preco_inicial)::int baixaram,
      coalesce(array_agg(a.preco_atual order by a.preco_atual), '{}') precos
    from anuncio a where a.estado = 'ativo' and ${onde} and ${unico('ativo')}`, p)).rows[0];
}

export async function saidasDoMercado(db: Db, f: FiltroMercado): Promise<SaidasMercado> {
  const { onde, p } = filtrar(f);
  return (await db.query(`select count(*)::int saidas, round(percentile_cont(0.5) within group (order by a.encerrado_em - a.primeira_vez))::int dias
    from anuncio a where a.estado = 'encerrado' and ${onde} and a.primeira_vez > ${INICIO} and ${unico('encerrado')}`, p)).rows[0];
}

export async function ultimaRecolha(db: Db): Promise<string | null> {
  return (await db.query(`select max(data)::text data from execucao where estado = 'completa'`)).rows[0].data;
}

/** Mediana em cada dia de recolha, com o preço que cada anúncio tinha nesse dia. */
export async function medianaPorDia(db: Db, f: FiltroMercado, dias: number): Promise<PontoDia[]> {
  const { onde, p } = filtrar(f);
  return (await db.query(`with dia as (
      select distinct data from execucao where estado = 'completa' and data > (select max(data) from execucao) - $${p.length + 1}::int),
    carro as (select a.id, a.primeira_vez, a.ultima_vez from anuncio a where ${onde} and ${unico()})
    select d.data::text, round(percentile_cont(0.5) within group (order by h.preco))::int mediana, count(*)::int anuncios
    from dia d join carro c on d.data between c.primeira_vez and c.ultima_vez
      cross join lateral (select preco from historico_preco h where h.anuncio_id = c.id and h.data <= d.data order by h.data desc limit 1) h
    group by d.data order by d.data`, [...p, dias])).rows;
}

export async function medianaPorAno(db: Db, f: FiltroMercado): Promise<PontoAno[]> {
  const { onde, p } = filtrar(f, ['ano']);
  return (await db.query(`select a.ano, ${MEDIANA} mediana, count(*)::int anuncios
    from anuncio a where a.estado = 'ativo' and a.ano is not null and ${onde} and ${unico('ativo')} group by a.ano order by a.ano`, p)).rows;
}

export async function medianaPorKm(db: Db, f: FiltroMercado, faixas: number[]): Promise<PontoKm[]> {
  const { onde, p } = filtrar(f, ['kmMin', 'kmMax']);
  const n = `$${p.length + 1}::int[]`;
  return (await db.query(`select (${n})[i] de, (${n})[i + 1] ate, mediana, anuncios from (
      select width_bucket(a.km, ${n}) i, ${MEDIANA} mediana, count(*)::int anuncios
      from anuncio a where a.estado = 'ativo' and a.km is not null and ${onde} and ${unico('ativo')} group by 1) x order by i`, [...p, faixas])).rows;
}

const COLUNAS = `a.id::text, a.modelo, a.variante, a.versao, a.ano, a.km, a.combustivel, a.caixa, a.preco_atual preco, a.preco_inicial,
      a.ultima_vez - a.primeira_vez dias, a.primeira_vez = ${INICIO} desde_o_inicio, f.nome fonte, a.url, a.distrito, count(*) over ()::int total`;

/** Todos os que estão à venda entre dois anos, com km conhecidos, para escolher os mais parecidos. */
export async function veiculosEntreAnos(db: Db, f: FiltroMercado, anoMin: number, anoMax: number): Promise<VeiculoBruto[]> {
  const { onde, p } = filtrar(f);
  return (await db.query(`select ${COLUNAS} from anuncio a join fonte f on f.id = a.fonte_id
    where a.estado = 'ativo' and a.km is not null and ${onde} and a.ano between $${p.length + 1} and $${p.length + 2} and ${unico('ativo')}`, [...p, anoMin, anoMax])).rows;
}

type Contagens = { no_distrito: number; sem_distrito: number };

/** Uma só consulta para tudo: com distâncias, os do distrito vêm primeiro e os de fora a seguir, do mais perto para o mais longe. */
export async function veiculosAtivos(db: Db, f: FiltroMercado, limite: number, salto: number, distancias: DistanciaDistrito[] = []): Promise<(VeiculoBruto & Contagens)[]> {
  const { onde, p } = filtrar(f);
  const n = p.length;
  return (await db.query(`select ${COLUNAS}, (count(*) filter (where z.km = 0) over ())::int no_distrito, (count(*) filter (where a.distrito is null) over ())::int sem_distrito
    from anuncio a join fonte f on f.id = a.fonte_id left join unnest($${n + 3}::text[], $${n + 4}::int[]) z(distrito, km) on z.distrito = a.distrito
    where a.estado = 'ativo' and ${onde} and ${unico('ativo')}
    order by z.km nulls last, a.preco_atual, a.id limit $${n + 1} offset $${n + 2}`, [...p, limite, salto, distancias.map(d => d.distrito), distancias.map(d => d.km)])).rows;
}
