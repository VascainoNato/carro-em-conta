import type { Db } from '../types/db.types.ts';

/** Insere os novos e atualiza os que já existiam. Um anúncio encerrado que reaparece volta a ativo. */
export async function gravarAnuncios(db: Db, execucaoId: number, fonteId: number, data: string) {
  await db.query(`insert into anuncio (fonte_id, id_externo, url, titulo, marca, modelo, variante, versao, combustivel, caixa, ano, km, preco_inicial, preco_atual, primeira_vez, ultima_vez, verificado_em, chave, distrito)
    select $2::int, id_externo, url, titulo, marca, modelo, variante, versao, combustivel, caixa, ano, km, preco, preco, $3::date, $3::date, $3::date, chave, distrito from recolha where execucao_id = $1
    on conflict (fonte_id, id_externo) do update set url = excluded.url, titulo = excluded.titulo, marca = excluded.marca, modelo = excluded.modelo, variante = excluded.variante, versao = excluded.versao,
      combustivel = coalesce(excluded.combustivel, anuncio.combustivel), caixa = coalesce(excluded.caixa, anuncio.caixa), ano = coalesce(excluded.ano, anuncio.ano), km = coalesce(excluded.km, anuncio.km),
      preco_atual = excluded.preco_atual, chave = excluded.chave, distrito = coalesce(excluded.distrito, anuncio.distrito), estado = 'ativo', faltas = 0, encerrado_em = null, ultima_vez = excluded.ultima_vez, verificado_em = excluded.verificado_em`, [execucaoId, fonteId, data]);
}

/** Soma uma falta a quem não apareceu e encerra quem chegou ao limite. Devolve quantos encerraram. */
export async function marcarFaltas(db: Db, execucaoId: number, fonteId: number, data: string, faltasParaEncerrar: number): Promise<number> {
  const r = await db.query(`update anuncio a set faltas = faltas + 1, verificado_em = $3::date,
      estado = case when faltas + 1 >= $4::int then 'encerrado' else 'ausente' end,
      encerrado_em = case when faltas + 1 >= $4::int then ultima_vez end
    where a.fonte_id = $2 and a.estado <> 'encerrado' and a.verificado_em < $3::date
      and not exists (select 1 from recolha r where r.execucao_id = $1 and r.id_externo = a.id_externo)
    returning estado`, [execucaoId, fonteId, data, faltasParaEncerrar]);
  return r.rows.filter(x => x.estado === 'encerrado').length;
}

/** Escolhe, entre os anúncios do mesmo carro, o que conta. Correr sempre que mudem anúncios: as contas do mercado confiam nesta marca. Sem chave, um anúncio não tem iguais. */
export async function marcarRepetidos(db: Db) {
  await db.query(`update anuncio a set principal = x.p, principal_estado = x.pe
    from (select id, chave is null or row_number() over (partition by chave order by fonte_id, id) = 1 p, chave is null or row_number() over (partition by chave, estado order by fonte_id, id) = 1 pe from anuncio) x
    where x.id = a.id and (a.principal, a.principal_estado) is distinct from (x.p, x.pe)`);
}

/** Volta a ler o modelo e a versão dos anúncios já gravados, com as regras de hoje. Devolve quantos mudaram. */
export async function reclassificar(db: Db, classificar: (marca: string, modelo: string, titulo: string, combustivel: string | null) => { modelo: string | null; variante: string | null }): Promise<number> {
  const { rows } = await db.query('select id::text, marca, modelo, variante, titulo, combustivel from anuncio where marca is not null and modelo is not null');
  const mudam = rows.flatMap(l => { const c = classificar(l.marca, l.modelo, l.titulo, l.combustivel); return c.modelo !== l.modelo || c.variante !== l.variante ? [{ id: l.id, ...c }] : []; });
  if (mudam.length) await db.query(`update anuncio a set modelo = x.modelo, variante = x.variante, chave = replace(a.chave, lower(a.marca) || '|' || a.modelo || '|', lower(a.marca) || '|' || x.modelo || '|')
    from jsonb_to_recordset($1::jsonb) as x(id bigint, modelo text, variante text) where a.id = x.id`, [JSON.stringify(mudam)]);
  return mudam.length;
}
