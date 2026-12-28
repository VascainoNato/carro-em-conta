import { STANDS_DIAS, STANDS_DIAS_REPETIR, STANDS_KM, STANDS_POR_PEDIDO } from '../config/stands.ts';
import { textoAno } from '../hooks/garagem.hook.ts';
import type { Db } from '../types/db.types.ts';
import type { CarroProcurado, PartilhaStands, StandCandidato } from '../types/stands.types.ts';

/** Um carro com um intervalo de anos conta se o intervalo tocar no que se procura. Primeiro as do mesmo distrito com um carro semelhante na garagem, depois as mais próximas. */
export async function standsDaZona(db: Db, conta: string, c: CarroProcurado): Promise<StandCandidato[]> {
  return (await db.query(`with eu as (select m.* from conta c join concelho m on m.codigo = c.concelho_codigo where c.id = $1),
    perto as (select l.id, l.dono_id, d.nome_stand, m.nome concelho, m.zona is not distinct from eu.zona mesma, round(12742 * asin(sqrt(
        sin(radians(m.latitude - eu.latitude) / 2) ^ 2 + cos(radians(eu.latitude)) * cos(radians(m.latitude)) * sin(radians(m.longitude - eu.longitude) / 2) ^ 2)))::int km
      from loja l join conta d on d.id = l.dono_id join concelho m on m.codigo = d.concelho_codigo cross join eu)
    select p.*, s.marca, s.modelo, s.ano, s.ano_min, s.ano_max, (select max(x.criado_em) from pedido_stand x where x.loja_id = p.id and x.conta_id = $1 and lower(x.marca) = lower($2) and lower(x.modelo) = lower($3) and x.criado_em > now() - make_interval(days => $8::int)) enviado
    from perto p left join lateral (select v.marca, v.modelo, v.ano, v.ano_min, v.ano_max from viatura v where v.loja_id = p.id and lower(v.marca) = lower($2) and lower(v.modelo) = lower($3)
        and ($4::int is null or coalesce(v.ano, v.ano_max, $4::int) >= $4::int) and ($5::int is null or coalesce(v.ano, v.ano_min, $5::int) <= $5::int) and (v.km is null or (($6::int is null or v.km >= $6::int) and ($7::int is null or v.km <= $7::int)))
        order by v.criada_em desc, v.id limit 1) s on true
    where p.km <= $9::int order by (p.mesma and s.marca is not null) desc, p.km, p.id limit $10::int`,
  [conta, c.marca, c.modelo, c.anoMin, c.anoMax, c.kmMin, c.kmMax, STANDS_DIAS_REPETIR, STANDS_KM, STANDS_POR_PEDIDO])).rows
    .map((l: any): StandCandidato => ({ id: l.id, nome: l.nome_stand, concelho: l.concelho, distanciaKm: l.km, enviadoEm: l.enviado ? new Date(l.enviado).toISOString() : null, dono: l.dono_id, semelhante: l.marca && `${l.marca} ${l.modelo[0].toUpperCase()}${l.modelo.slice(1)} ${textoAno({ ano: l.ano, anoMin: l.ano_min, anoMax: l.ano_max })}` }));
}

/** Tranca a conta: dois cliques seguidos não enviam dois pedidos. Diz quantas lojas já contactou hoje. */
export async function trancarPedidos(db: Db, conta: string): Promise<number> {
  await db.query('select 1 from conta where id = $1 for update', [conta]);
  return (await db.query("select count(*)::int n from pedido_stand where conta_id = $1 and criado_em > now() - interval '1 day'", [conta])).rows[0].n;
}
export async function gravarPedido(db: Db, p: { conta: string; loja: string; consulta: string; marca: string; modelo: string; sozinho: boolean }) {
  await db.query('insert into pedido_stand (conta_id, loja_id, consulta_id, marca, modelo, sozinho) values ($1, $2, $3, $4, $5, $6)', [p.conta, p.loja, p.consulta, p.marca, p.modelo, p.sozinho]);
}
export async function apagarPedidosAntigos(db: Db) { await db.query('delete from pedido_stand where criado_em < now() - make_interval(days => $1::int)', [STANDS_DIAS]); }

export async function lerPartilha(db: Db, conta: string): Promise<PartilhaStands> { return (await db.query('select partilha_stands p from conta where id = $1', [conta])).rows[0].p; }
/** Guarda-se quando foi escolhida: é a autorização da pessoa. */
export async function gravarPartilha(db: Db, conta: string, p: PartilhaStands) { await db.query('update conta set partilha_stands_em = case when partilha_stands = $2 then partilha_stands_em else now() end, partilha_stands = $2 where id = $1', [conta, p]); }
