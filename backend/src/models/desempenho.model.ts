import { passoDe } from '../config/processos.ts';
import { COM_COLUNA } from './quadro.model.ts';
import type { Db } from '../types/db.types.ts';
import type { Desempenho } from '../types/desempenho.types.ts';
import type { Acao } from '../types/processo.types.ts';

/** "pessoa" é sempre quem fez a consulta. A null são todas. */
export interface FiltroDesempenho { loja: string; pessoa: string | null; dias: number }
const valores = (f: FiltroDesempenho) => [f.loja, f.pessoa, f.dias];
/** As comparações não têm percurso na loja, e as canceladas e as simulações não contam. */
const DA_LOJA = `q.loja_id = $1 and q.cancelada_em is null and q.tipo_lista <> 'comparar' and q.atendimento_id is null and ($2::uuid is null or q.conta_id = $2::uuid)`;
const DESDE = 'now() - make_interval(days => $3::int)', PASSOS = { dia: 'day', semana: 'week', mes: 'month' } as const;

export async function contarAcoes(db: Db, f: FiltroDesempenho): Promise<{ acao: Acao; total: number; corrigidas: number }[]> {
  return (await db.query(`select e.acao, count(*)::int total, count(*) filter (where e.dados ? 'depois')::int corrigidas from processo_evento e join consulta q on q.id = e.consulta_id
    where ${DA_LOJA} and e.criado_em > ${DESDE} group by e.acao`, valores(f))).rows;
}
/** Minutos entre cada pedido e a primeira resposta. Os que ainda esperam não contam. */
export async function tempoDeResposta(db: Db, f: FiltroDesempenho): Promise<number | null> {
  const { rows: [l] } = await db.query(`select percentile_cont(0.5) within group (order by extract(epoch from r.quando - e.criado_em) / 60) minutos
    from processo_evento e join consulta q on q.id = e.consulta_id
      join lateral (select min(x.criado_em) quando from processo_evento x where x.consulta_id = e.consulta_id and x.id > e.id and x.acao in ('aprovar', 'devolver', 'recusar')) r on r.quando is not null
    where e.acao = 'pedir' and ${DA_LOJA} and e.criado_em > ${DESDE}`, valores(f));
  return l.minutos === null ? null : Math.round(Number(l.minutos));
}
export async function contarPorPessoa(db: Db, f: FiltroDesempenho): Promise<{ id: string; nome: string; consultas: number; feitos: number; perdidos: number }[]> {
  return (await db.query(`select c.id, c.nome, count(q.id) filter (where q.feita_em > ${DESDE})::int consultas,
      count(p.*) filter (where p.estado = 'feito' and p.mudou_em > ${DESDE})::int feitos, count(p.*) filter (where p.estado = 'perdido' and p.mudou_em > ${DESDE})::int perdidos
    from conta c left join consulta q on q.conta_id = c.id and ${DA_LOJA} left join processo p on p.consulta_id = q.id
    where c.loja_id = $1 and ($2::uuid is null or c.id = $2::uuid) group by c.id, c.nome order by feitos desc, consultas desc, unaccent(lower(c.nome)), c.id`, valores(f))).rows;
}
export async function contarEstados(db: Db, f: FiltroDesempenho): Promise<Desempenho['estados']> {
  return (await db.query(`select coalesce(p.estado, 'consulta') estado, qc.nome, count(*)::int total from consulta q left join processo p on p.consulta_id = q.id ${COM_COLUNA} where ${DA_LOJA} and q.feita_em > ${DESDE} group by 1, 2`, valores(f))).rows
    .map((l: any) => ({ estado: l.estado, total: l.total, ...(passoDe(l.estado, l.nome) && { passo: passoDe(l.estado, l.nome) }) }));
}
export async function contarMotivos(db: Db, f: FiltroDesempenho): Promise<Desempenho['motivos']> {
  return (await db.query(`select p.motivo, count(*)::int total from processo p join consulta q on q.id = p.consulta_id where ${DA_LOJA} and p.estado = 'perdido' and p.mudou_em > ${DESDE} group by p.motivo order by total desc, p.motivo`, valores(f))).rows;
}
/** Um ponto por dia, semana ou mês, também quando não houve nada. Os dias são os de Portugal. */
export async function contarNoTempo(db: Db, f: FiltroDesempenho, passo: Desempenho['passo']): Promise<Desempenho['serie']> {
  const p = PASSOS[passo], em = (t: string) => `date_trunc('${p}', (${t}) at time zone 'Europe/Lisbon')`;
  return (await db.query(`with q as (select q.feita_em, p.estado, p.mudou_em from consulta q left join processo p on p.consulta_id = q.id where ${DA_LOJA})
    select to_char(s.inicio, 'YYYY-MM-DD') inicio, (select count(*)::int from q where q.feita_em > ${DESDE} and ${em('q.feita_em')} = s.inicio) consultas,
      (select count(*)::int from q where q.estado = 'feito' and q.mudou_em > ${DESDE} and ${em('q.mudou_em')} = s.inicio) feitos
    from generate_series(${em(DESDE)}, ${em('now()')}, interval '1 ${p}') s(inicio) order by s.inicio`, valores(f))).rows;
}
