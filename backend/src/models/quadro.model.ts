import type { Db } from '../types/db.types.ts';
import type { Coluna, EstadoNoQuadro } from '../types/processo.types.ts';

/** A coluna onde está um processo "p", para se saber o nome que a loja lhe deu. As concluídas dizem como terminaram, e não o nome da coluna. */
export const COM_COLUNA = `left join quadro_coluna qc on qc.loja_id = p.loja_id and (qc.id = p.coluna_id or qc.chave = case p.estado when 'avaliacao' then 'avaliacao' when 'alteracoes' then 'alteracoes' when 'aprovada' then 'aprovadas' when 'proposta' then 'proposta' end)`;

export interface LinhaColuna { uuid: string; chave: Coluna | null; nome: string; ativa: boolean }
/** Vazio se a loja nunca mexeu nas colunas. */
export async function lerColunas(db: Db, lojaId: string): Promise<LinhaColuna[]> {
  return (await db.query('select id uuid, chave, nome, ativa from quadro_coluna where loja_id = $1 order by ordem, id', [lojaId])).rows;
}
export const lerVersao = async (db: Db, lojaId: string): Promise<number> => (await db.query('select quadro_versao v from loja where id = $1', [lojaId])).rows[0]?.v ?? 0;
/** Quem edita as colunas espera por quem está a mudar consultas, e ao contrário. Duas consultas podem mudar ao mesmo tempo. */
export async function trancarQuadro(db: Db, lojaId: string, modo: 'usar' | 'editar') {
  await db.query(`select 1 from loja where id = $1 for ${modo === 'editar' ? 'update' : 'share'}`, [lojaId]);
}
export async function subirVersao(db: Db, lojaId: string) {
  await db.query('update loja set quadro_versao = quadro_versao + 1 where id = $1', [lojaId]);
}

/** Quantas consultas há em cada sítio. Com "canceladas", conta também essas, que têm de mudar de coluna como as outras. */
export async function contarNasColunas(db: Db, lojaId: string, { canceladas }: { canceladas: boolean }): Promise<{ estado: EstadoNoQuadro; coluna: string | null; total: number }[]> {
  return (await db.query(`select coalesce(p.estado, 'consulta') estado, p.coluna_id coluna, count(*)::int total from consulta q left join processo p on p.consulta_id = q.id
    where q.loja_id = $1 and q.tipo_lista <> 'comparar' and q.atendimento_id is null and ($2::boolean or q.cancelada_em is null) group by 1, 2`, [lojaId, canceladas])).rows;
}

export async function gravarColuna(db: Db, lojaId: string, c: { uuid: string | null; chave: Coluna | null; nome: string; ordem: number; ativa: boolean }) {
  if (c.uuid) await db.query('update quadro_coluna set nome = $3, ordem = $4, ativa = $5 where loja_id = $1 and id = $2', [lojaId, c.uuid, c.nome, c.ordem, c.ativa]);
  else await db.query('insert into quadro_coluna (loja_id, chave, nome, ordem, ativa) values ($1, $2, $3, $4, $5)', [lojaId, c.chave, c.nome, c.ordem, c.ativa]);
}
export async function apagarColuna(db: Db, lojaId: string, uuid: string) {
  await db.query('delete from quadro_coluna where loja_id = $1 and id = $2 and chave is null', [lojaId, uuid]);
}

/** Muda todas as consultas de uma coluna para outra e escreve-o no histórico de cada uma. A aprovação e as contas ficam. */
export async function mudarDeColuna(db: Db, lojaId: string, de: { estados: EstadoNoQuadro[]; coluna: string | null }, para: { estado: EstadoNoQuadro; coluna: string | null }, quem: string, dados: object) {
  await db.query(`with m as (update processo set estado = $4, coluna_id = $5::uuid, versao = versao + 1, mudou_em = now() where loja_id = $1 and estado = any($2::text[]) and coluna_id is not distinct from $3::uuid returning consulta_id)
    insert into processo_evento (consulta_id, conta_id, acao, dados) select consulta_id, $6, 'mover', $7::jsonb from m`, [lojaId, de.estados, de.coluna, para.estado, para.coluna, quem, JSON.stringify(dados)]);
}
