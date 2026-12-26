import type { Db } from '../types/db.types.ts';

/** Só grava quando o preço mudou. Tem de correr antes de atualizar os anúncios. */
export async function gravarPrecosAlterados(db: Db, execucaoId: number, fonteId: number, data: string) {
  await db.query(`insert into historico_preco (anuncio_id, data, preco)
    select a.id, $3::date, r.preco from recolha r join anuncio a on a.fonte_id = $2 and a.id_externo = r.id_externo
    where r.execucao_id = $1 and r.preco <> a.preco_atual
    on conflict (anuncio_id, data) do update set preco = excluded.preco`, [execucaoId, fonteId, data]);
}

export async function gravarPrecosIniciais(db: Db, fonteId: number, data: string) {
  await db.query(`insert into historico_preco (anuncio_id, data, preco)
    select id, primeira_vez, preco_inicial from anuncio where fonte_id = $1 and primeira_vez = $2::date on conflict do nothing`, [fonteId, data]);
}
