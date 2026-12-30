import type { AnuncioGravado } from '../types/anuncioColado.types.ts';
import type { Db } from '../types/db.types.ts';

/** O anúncio com este link, escrito de qualquer das formas que o site aceita (ver link_anuncio, no schema.sql). Se houver mais do que um, o que está à venda. */
export async function procurarPorLink(db: Db, link: string): Promise<AnuncioGravado | null> {
  return (await db.query(`select a.id::text, a.marca, a.modelo, a.variante, a.ano, a.km, a.combustivel, a.caixa, a.preco_atual preco, a.preco_inicial, a.estado, a.ultima_vez::text visto_em,
      a.ultima_vez - a.primeira_vez dias, a.primeira_vez = (select min(e.data) from execucao e where e.fonte_id = a.fonte_id) desde_o_inicio, f.nome fonte, a.url,
      coalesce((select jsonb_agg(jsonb_build_object('data', h.data, 'preco', h.preco) order by h.data) from historico_preco h where h.anuncio_id = a.id), '[]') precos
    from anuncio a join fonte f on f.id = a.fonte_id where link_anuncio(a.url) = link_anuncio($1) order by a.estado = 'ativo' desc, a.ultima_vez desc, a.id limit 1`, [link])).rows[0] ?? null;
}
