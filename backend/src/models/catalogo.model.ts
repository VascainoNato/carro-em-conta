import { PARECIDOS_MINIMO } from '../config/regras.ts';
import type { Db } from '../types/db.types.ts';
import type { Candidato } from '../types/pesquisa.types.ts';

export async function refazerCatalogo(db: Db) {
  await db.query('delete from catalogo');
  await db.query(`insert into catalogo (marca, modelo, texto, anuncios)
    select marca, modelo, regexp_replace(lower(unaccent(marca || ' ' || modelo)), '[^a-z0-9.]+', ' ', 'g'), count(*)
    from (select marca, modelo from anuncio where marca is not null and modelo is not null
      -- As versões que se podem escolher também se procuram: "bmw 320d".
      union all select marca, modelo || ' ' || variante from (select marca, modelo, variante, count(*) filter (where estado = 'ativo') over (partition by marca, modelo, variante) n from anuncio where variante is not null) v where n >= $1::int) a
    group by marca, modelo`, [PARECIDOS_MINIMO]);
}

/** Modelos mais parecidos com o texto. O catálogo tem poucos milhares de linhas, por isso não precisa de índice. */
export async function procurarModelos(db: Db, texto: string, minimo: number, limite: number): Promise<Candidato[]> {
  return (await db.query(`select marca, modelo, anuncios, parecenca from (
      select marca, modelo, anuncios, word_similarity($1, texto) proximidade,
        (0.6 * word_similarity($1, texto) + 0.4 * similarity($1, texto)
          -- "rs3" tem de ganhar ao "rs5", que se escreve quase igual.
          + case when string_to_array(modelo, ' ') && array(select p from unnest(string_to_array($1, ' ')) p where p ~ '^(rs|sq|s)\\d$') then 0.3 else 0 end)::float8 parecenca
      from catalogo) c
    where proximidade >= $2 order by parecenca desc, anuncios desc, modelo limit $3`, [texto, minimo, limite])).rows;
}

export async function guardarSemResultado(db: Db, texto: string, data: string) {
  await db.query(`insert into pesquisa_sem_resultado (texto, data) values ($1, $2::date)
    on conflict (texto, data) do update set vezes = pesquisa_sem_resultado.vezes + 1`, [texto, data]);
}

export async function listarCatalogo(db: Db): Promise<{ marca: string; modelo: string; variante: string | null; anuncios: number }[]> {
  return (await db.query(`select marca, modelo, variante, count(*)::int anuncios from anuncio where estado = 'ativo' and marca is not null and modelo is not null group by marca, modelo, variante order by marca, modelo, variante`)).rows;
}
