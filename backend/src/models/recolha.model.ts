import type { LinhaRecolha } from '../types/anuncio.types.ts';
import type { Db } from '../types/db.types.ts';

const LOTE = 5000;

export async function inserirRecolha(db: Db, execucaoId: number, linhas: LinhaRecolha[]) {
  for (let i = 0; i < linhas.length; i += LOTE)
    await db.query(`insert into recolha (execucao_id, id_externo, url, titulo, preco, ano, km, marca, modelo, variante, versao, combustivel, caixa, chave, distrito)
      select $1::bigint, x.id_externo, x.url, x.titulo, x.preco, x.ano, x.km, x.marca, x.modelo, x.variante, x.versao, x.combustivel, x.caixa, x.chave, x.distrito from jsonb_to_recordset($2::jsonb) as x(id_externo text, url text, titulo text, preco int, ano int, km int, marca text, modelo text, variante text, versao text, combustivel text, caixa text, chave text, distrito text)`,
      [execucaoId, JSON.stringify(linhas.slice(i, i + LOTE))]);
}

export async function contarPrecosAlterados(db: Db, execucaoId: number, fonteId: number): Promise<number> {
  const r = await db.query(`select count(*) n from recolha r join anuncio a on a.fonte_id = $2 and a.id_externo = r.id_externo
    where r.execucao_id = $1 and r.preco <> a.preco_atual`, [execucaoId, fonteId]);
  return Number(r.rows[0].n);
}

export async function contarNovos(db: Db, execucaoId: number, fonteId: number): Promise<number> {
  const r = await db.query(`select count(*) n from recolha r where r.execucao_id = $1
    and not exists (select 1 from anuncio a where a.fonte_id = $2 and a.id_externo = r.id_externo)`, [execucaoId, fonteId]);
  return Number(r.rows[0].n);
}

export async function apagarRecolha(db: Db, execucaoId: number) {
  await db.query('delete from recolha where execucao_id = $1', [execucaoId]);
}
