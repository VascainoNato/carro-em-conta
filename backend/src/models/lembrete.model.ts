import type { Db } from '../types/db.types.ts';
import type { PedidoLembretes, TipoLembrete } from '../types/lembrete.types.ts';

/** O último aviso dado de cada lembrete, como vem de "avisoDe". */
export type Avisados = Partial<Record<TipoLembrete, string>>;
export interface LinhaLembretes extends PedidoLembretes { viatura: string; avisados: Avisados }

const DIA = (c: string) => `to_char(${c}, 'YYYY-MM-DD')`;
export async function lerLembretes(db: Db, viaturas: string[]): Promise<LinhaLembretes[]> {
  const { rows } = await db.query(`select viatura_id, iuc, ${DIA('matricula')} matricula, ${DIA('inspecao')} inspecao, ${DIA('seguro')} seguro, avisados from viatura_lembrete where viatura_id = any($1::uuid[])`, [viaturas]);
  return rows.map((l: any) => ({ viatura: l.viatura_id, iuc: l.iuc, inspecao: l.matricula || l.inspecao ? { matricula: l.matricula, data: l.inspecao } : null, seguro: l.seguro, avisados: l.avisados }));
}
export async function gravarLembretes(db: Db, viatura: string, { iuc, inspecao, seguro }: PedidoLembretes, avisados: Avisados) {
  await db.query(`insert into viatura_lembrete (viatura_id, iuc, matricula, inspecao, seguro, avisados) values ($1, $2, $3::date, $4::date, $5::date, $6::jsonb)
    on conflict (viatura_id) do update set iuc = excluded.iuc, matricula = excluded.matricula, inspecao = excluded.inspecao, seguro = excluded.seguro, avisados = excluded.avisados`,
  [viatura, iuc, inspecao?.matricula ?? null, inspecao?.data ?? null, seguro, JSON.stringify(avisados)]);
}
/** Sem nenhum lembrete, não se guarda data nenhuma. */
export async function apagarLembretes(db: Db, viatura: string) { await db.query('delete from viatura_lembrete where viatura_id = $1', [viatura]); }
export async function marcarLembrados(db: Db, viatura: string, avisados: Avisados) { await db.query('update viatura_lembrete set avisados = avisados || $2::jsonb where viatura_id = $1', [viatura, JSON.stringify(avisados)]); }
