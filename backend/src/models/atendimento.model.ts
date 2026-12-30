import { A_TRATAR, COM_CONTACTO, nivelDaEspera, VEM_DE } from '../config/solicitacoes.ts';
import { saltar } from '../hooks/pagina.hook.ts';
import type { Db } from '../types/db.types.ts';
import type { Fatia } from '../types/pagina.types.ts';
import type { CarroPedido, EstadoAtendimento, FiltroPedidos, MapaPedidos, PedidoAberto, PedidoCliente, SimulacaoPedido } from '../types/solicitacao.types.ts';
import { EM_COMUM, LOJAS } from './solicitacao.model.ts';

const TRATAR = `any('{${A_TRATAR.join(',')}}'::text[])`;
/** Os que se podem atender e os que a loja está a tratar. Só destes se sabe o ponto e o primeiro nome. */
const VIVO = `(s.estado = 'aberta' and a.estado in ('enviada', 'ignorada') or s.estado <> 'encerrada' and a.estado = ${TRATAR})`;
const LAT = `(case when ${VIVO} then s.latitude end)`, LON = `(case when ${VIVO} then s.longitude end)`, DE_LAT = `coalesce(${LAT}, m.latitude)`, DE_LON = `coalesce(${LON}, m.longitude)`;
const DISTANCIA = `round(2 * 6371 * asin(least(1, sqrt(sin(radians(${DE_LAT} - n.latitude) / 2) ^ 2 + cos(radians(n.latitude)) * cos(radians(${DE_LAT})) * sin(radians(${DE_LON} - n.longitude) / 2) ^ 2))))::int`;
/**
 * Os pedidos que uma loja pode ver: os que lhe foram entregues, ainda abertos, e que continuam a ter um distrito em comum com ela.
 * Os que já aceitou ficam com ela, mesmo em pausa ou de outro distrito, até a pessoa os encerrar. Os de um negócio feito ficam sempre.
 * "m" é o concelho da pessoa e "n" o da loja.
 */
const LIGAR = `from atendimento a join solicitacao s on s.id = a.solicitacao_id join consulta k on k.id = s.consulta_id join ${LOJAS} l on l.id = a.loja_id
  join concelho m on m.codigo = s.concelho_codigo join loja j on j.id = a.loja_id join conta d on d.id = j.dono_id join concelho n on n.codigo = d.concelho_codigo
  where a.loja_id = $1`;
const ABERTO = `(${VIVO} and (a.estado not in ('enviada', 'ignorada') or ${EM_COMUM}) or a.estado = 'feito')`, DA_LOJA = `${LIGAR} and ${ABERTO}`;
/** Com os que já terminaram: só para a lista e o mapa. */
const COM_ANTIGOS = `${LIGAR} and (${ABERTO} or a.estado in ('recusada', 'desistiu') or s.estado = 'encerrada')`;
const GRUPO = `case when a.estado = 'feito' then 'concluida' when s.estado = 'encerrada' then 'encerrada' when a.estado = ${TRATAR} then 'tratar' when a.estado in ('recusada', 'desistiu') then 'concluida' else a.estado end`;
const numero = (c: string) => `(s.carro->>'${c}')::numeric`, DIA = (n: string) => `(${n}::date)::timestamp at time zone 'Europe/Lisbon'`;
/** O fim do que a pessoa disse tem de chegar ao princípio do que se procura, e ao contrário. Quem não disse nada não serve. */
const cruza = (c: 'ano' | 'km', de: string, ate: string) => `(${de}::numeric is null or coalesce(${numero(c)}, ${numero(`${c}Max`)}, case when ${numero(`${c}Min`)} is not null then 'infinity'::numeric end) >= ${de}::numeric)
  and (${ate}::numeric is null or coalesce(${numero(c)}, ${numero(`${c}Min`)}, case when ${numero(`${c}Max`)} is not null then 0 end) <= ${ate}::numeric)`;
const FILTROS = `and ${GRUPO} = any($2::text[]) and ($3::text is null or s.operacao = $3) and ($4::text is null or k.prazo = $4) and ($5::text is null or lower(s.carro->>'marca') = lower($5))
  and ($6::int is null or ${DISTANCIA} <= $6) and ($7::text is null or s.criada_em >= ${DIA('$7')}) and ($8::text is null or s.criada_em < ${DIA('($8::date + 1)')}) and ${cruza('ano', '$9', '$10')} and ${cruza('km', '$11', '$12')}`;
const valores = (loja: string, f: FiltroPedidos) => [loja, f.estado, f.operacao ?? null, f.prazo ?? null, f.marca ?? null, f.distancia ?? null, f.dataMin ?? null, f.dataMax ?? null, f.anoMin ?? null, f.anoMax ?? null, f.kmMin ?? null, f.kmMax ?? null];

const LER = `select s.id, s.operacao, s.carro, k.prazo, s.criada_em, a.estado, ${GRUPO} grupo, ${ABERTO} aberto, m.codigo, m.nome, m.zona, ${LAT} lat, ${LON} lon, s.precisao, ${DISTANCIA} distancia, floor(extract(epoch from now() - a.criado_em) / 86400)::int dias,
  case when s.precisao is not null and ${VIVO} then (select split_part(btrim(nome), ' ', 1) from conta where id = s.conta_id) end primeiro_nome, a.responsavel_id, (select nome from conta where id = a.responsavel_id) responsavel, a.consulta_id, (select id from conversa where atendimento_id = a.id) conversa, a.mudou_em`;
const tratar = (l: any): PedidoCliente => ({ id: l.id, operacao: l.operacao, carro: l.carro, prazo: l.prazo, criadaEm: new Date(l.criada_em).toISOString(), estado: l.estado, grupo: l.grupo, aberto: l.aberto, nome: l.primeiro_nome,
  concelho: { codigo: l.codigo, nome: l.nome, zona: l.zona }, local: l.lat === null ? null : { ponto: [l.lon, l.lat], precisao: l.precisao }, distancia: l.distancia, espera: l.grupo === 'enviada' ? { dias: l.dias, nivel: nivelDaEspera(l.dias) } : null,
  ...(l.estado !== 'enviada' && l.estado !== 'ignorada' && { atendimento: { responsavel: l.responsavel_id && { id: l.responsavel_id, nome: l.responsavel }, consulta: l.consulta_id, conversa: l.conversa, desde: new Date(l.mudou_em).toISOString() } }) });

/** As que já estavam abertas quando a loja entrou, ou quando passou a atender outro distrito. */
export async function entregarALoja(db: Db, loja: string) {
  await db.query(`insert into atendimento (solicitacao_id, loja_id) select s.id, l.id from solicitacao s join ${LOJAS} l on ${EM_COMUM}
    where l.id = $1 and s.estado = 'aberta' and not exists (select 1 from atendimento a where a.solicitacao_id = s.id and a.loja_id = l.id) on conflict do nothing`, [loja]);
}

export async function listarPedidos(db: Db, loja: string, f: FiltroPedidos & Fatia): Promise<{ linhas: PedidoCliente[]; total: number }> {
  const onde = `${COM_ANTIGOS} ${FILTROS} and ($13::text is null or m.zona = $13) and ($14::text is null or m.codigo = $14)`, v = [...valores(loja, f), f.zona ?? null, f.concelho ?? null];
  const [linhas, total] = await Promise.all([
    db.query(`${LER} ${onde} order by s.criada_em desc, s.id limit $15::int offset $16::int`, [...v, f.porPagina, saltar(f)]),
    db.query(`select count(*)::int n ${onde}`, v),
  ]);
  return { linhas: linhas.rows.map(tratar), total: total.rows[0].n };
}
export async function obterPedido(db: Db, loja: string, id: string): Promise<PedidoAberto | null> {
  const l = (await db.query(`${LER}, (select json_build_object('nome', c.nome, 'email', c.email) from conta c where c.id = s.conta_id and a.estado = any($3::text[])) contacto ${DA_LOJA} and s.id = $2`, [loja, id, COM_CONTACTO])).rows[0];
  return l ? { ...tratar(l), contacto: l.contacto, simulacoes: [] } : null;
}
/** Os que esta pessoa aceitou ou lhe deram, e que ainda não têm consulta. Sem pessoa, os de toda a loja. */
export async function listarPorAvaliar(db: Db, loja: string, pessoa: string | null): Promise<PedidoCliente[]> {
  return (await db.query(`${LER} ${DA_LOJA} and a.estado = any($2::text[]) and a.consulta_id is null and ($3::uuid is null or a.responsavel_id = $3::uuid) order by a.mudou_em, s.id limit 50`, [loja, A_TRATAR, pessoa])).rows.map(tratar);
}
export async function mapaDosPedidos(db: Db, loja: string, f: FiltroPedidos, pontos: number): Promise<Omit<MapaPedidos, 'zonas' | 'espera'>> {
  const v = valores(loja, f), [onde, concelhos, um, marcas] = await Promise.all([
    db.query(`select m.codigo concelho, m.zona, l.zonas distritos from ${LOJAS} l join loja j on j.id = l.id join conta d on d.id = j.dono_id join concelho m on m.codigo = d.concelho_codigo where l.id = $1`, [loja]),
    db.query(`select m.codigo, count(*)::int pedidos ${COM_ANTIGOS} ${FILTROS} group by m.codigo order by m.codigo`, v),
    db.query(`${LER} ${COM_ANTIGOS} ${FILTROS} order by s.criada_em desc, s.id limit $13::int`, [...v, pontos]),
    // Sem o filtro da marca, senão só aparecia a escolhida.
    db.query(`select distinct s.carro->>'marca' marca ${COM_ANTIGOS} and ${GRUPO} = any($2::text[]) order by 1`, [loja, f.estado]),
  ]);
  const { concelho, zona, distritos } = onde.rows[0];
  return { loja: { concelho, zona }, distritos: distritos.toSorted((a: string, b: string) => a.localeCompare(b, 'pt')), total: concelhos.rows.reduce((s, c) => s + c.pedidos, 0), concelhos: concelhos.rows as MapaPedidos['concelhos'], pontos: um.rows.map(tratar), marcas: marcas.rows.map(l => l.marca) };
}

export async function mudarAtendimento(db: Db, loja: string, id: string, estado: 'enviada' | 'ignorada') {
  await db.query("update atendimento set estado = $3, mudou_em = now() where loja_id = $1 and solicitacao_id = $2 and estado <> $3 and estado in ('enviada', 'ignorada')", [loja, id, estado]);
}
export interface PedidoSeguido { atendimento: string; /** Quem trata do pedido na loja. */ responsavel: string | null; solicitacao: string; conta: string; email: string; loja: string; operacao: 'comprar' | 'vender'; carro: CarroPedido }
const DE_QUEM = 'from solicitacao s join conta c on c.id = s.conta_id where s.id = a.solicitacao_id', SEGUIDO = 'returning a.id atendimento, a.responsavel_id responsavel, s.id solicitacao, s.conta_id conta, c.email, a.loja_id loja, s.operacao, s.carro';

/** Prende o pedido até ao fim da transação: de duas pessoas a aceitar ao mesmo tempo, só a primeira o encontra por aceitar. */
export async function trancarPedido(t: Db, loja: string, id: string) {
  await t.query('select 1 from atendimento where loja_id = $1 and solicitacao_id = $2 for update', [loja, id]);
}
export async function aceitarPedido(t: Db, loja: string, id: string, responsavel: string): Promise<PedidoSeguido> {
  return (await t.query(`update atendimento a set estado = 'aceite', responsavel_id = $3, mudou_em = now() ${DE_QUEM} and a.loja_id = $1 and a.solicitacao_id = $2 ${SEGUIDO}`, [loja, id, responsavel])).rows[0];
}
/** A consulta é de quem a fez: quem fica com o pedido faz a sua. Com o cliente já a falar com a loja, fica a que lhe deu a proposta. */
export async function mudarResponsavel(t: Db, loja: string, id: string, responsavel: string) {
  await t.query(`update atendimento set responsavel_id = $3, consulta_id = case when estado in ('conversa', 'confirmar') then consulta_id end where loja_id = $1 and solicitacao_id = $2`, [loja, id, responsavel]);
}
/** Guarda a consulta como simulação deste pedido. A que já é a resposta fica como está. */
export async function marcarSimulacao(t: Db, loja: string, id: string, consulta: string) {
  await t.query('update consulta set atendimento_id = a.id from atendimento a where a.loja_id = $1 and a.solicitacao_id = $2 and consulta.id = $3 and a.consulta_id is distinct from consulta.id', [loja, id, consulta]);
}
export async function listarSimulacoes(db: Db, loja: string, id: string, conta: string): Promise<SimulacaoPedido[]> {
  return (await db.query('select q.id, q.numero, q.valor, q.feita_em from consulta q join atendimento a on a.id = q.atendimento_id where a.loja_id = $1 and a.solicitacao_id = $2 and q.conta_id = $3 and q.cancelada_em is null order by q.feita_em desc, q.id limit 20', [loja, id, conta])).rows
    .map((l: any) => ({ id: l.id, numero: l.numero, valor: l.valor === null ? null : Number(l.valor), feitaEm: new Date(l.feita_em).toISOString() }));
}
/** Falso se não for uma simulação deste pedido, feita por esta pessoa e por cancelar. */
export async function deixarDeSimular(t: Db, loja: string, id: string, conta: string, consulta: string): Promise<boolean> {
  return (await t.query('update consulta set atendimento_id = null from atendimento a where a.id = consulta.atendimento_id and a.loja_id = $1 and a.solicitacao_id = $2 and consulta.conta_id = $3 and consulta.id = $4 and consulta.cancelada_em is null returning consulta.id', [loja, id, conta, consulta])).rows.length > 0;
}
export async function ligarConsulta(t: Db, loja: string, id: string, consulta: string) {
  await t.query('update atendimento set consulta_id = $3 where loja_id = $1 and solicitacao_id = $2', [loja, id, consulta]);
}

/** Passa o pedido a outra fase, a partir da consulta da loja ou do próprio pedido. Null se já lá estava, se já passou dela ou se a pessoa o encerrou. */
export async function mudarFase(t: Db, onde: { consulta: string } | { loja: string; solicitacao: string } | { conta: string; solicitacao: string; atendimento: string }, fase: keyof typeof VEM_DE): Promise<PedidoSeguido | null> {
  const [filtro, v] = 'consulta' in onde ? ['a.consulta_id = $3', [onde.consulta]] : 'atendimento' in onde ? ['s.conta_id = $3 and s.id = $4 and a.id = $5', [onde.conta, onde.solicitacao, onde.atendimento]] : ['a.loja_id = $3 and a.solicitacao_id = $4', [onde.loja, onde.solicitacao]];
  return (await t.query(`update atendimento a set estado = $1, mudou_em = now() ${DE_QUEM} and s.estado <> 'encerrada' and a.estado = any($2::text[]) and ${filtro} ${SEGUIDO}`, [fase, VEM_DE[fase], ...v])).rows[0] ?? null;
}
/** O negócio afinal não está feito: volta ao que era, conforme o que já havia. */
export async function voltarDeConfirmar(t: Db, onde: { consulta: string } | { conta: string; solicitacao: string; atendimento: string }): Promise<PedidoSeguido | null> {
  const [filtro, v] = 'consulta' in onde ? ['a.consulta_id = $1', [onde.consulta]] : ['s.conta_id = $1 and s.id = $2 and a.id = $3', [onde.conta, onde.solicitacao, onde.atendimento]];
  return (await t.query(`update atendimento a set mudou_em = now(), estado = case when exists (select 1 from conversa where atendimento_id = a.id) then 'conversa' when exists (select 1 from proposta where consulta_id = a.consulta_id) then 'proposta' else 'preparar' end
    ${DE_QUEM} and a.estado = 'confirmar' and ${filtro} ${SEGUIDO}`, v)).rows[0] ?? null;
}
/** O pedido a que esta consulta responde, e em que fase está. */
export async function pedidoDaConsulta(t: Db, consulta: string): Promise<(PedidoSeguido & { fase: EstadoAtendimento }) | null> {
  return (await t.query(`select a.id atendimento, a.responsavel_id responsavel, s.id solicitacao, s.conta_id conta, c.email, a.loja_id loja, s.operacao, s.carro, a.estado fase
    from atendimento a join solicitacao s on s.id = a.solicitacao_id join conta c on c.id = s.conta_id where a.consulta_id = $1 for update of a`, [consulta])).rows[0] ?? null;
}
/** As lojas que estão a tratar de um pedido, e quem o trata em cada uma. */
export async function quemTrata(t: Db, solicitacao: string): Promise<{ loja: string; responsavel: string | null }[]> {
  return (await t.query('select loja_id loja, responsavel_id responsavel from atendimento where solicitacao_id = $1 and estado = any($2::text[])', [solicitacao, A_TRATAR])).rows;
}
/** Se esta consulta responde a um pedido que a loja ainda trata. */
export async function respondeAPedido(db: Db, consulta: string): Promise<boolean> {
  return (await db.query("select exists(select 1 from atendimento a join solicitacao s on s.id = a.solicitacao_id where a.consulta_id = $1 and a.estado = any($2::text[]) and s.estado <> 'encerrada') tem", [consulta, A_TRATAR])).rows[0].tem;
}

export async function gravarDistritos(t: Db, loja: string, zonas: string[]) {
  // Dois gerentes ao mesmo tempo: fica a escolha do último, e não a soma das duas.
  await t.query('select 1 from loja where id = $1 for update', [loja]);
  await t.query('delete from loja_distrito where loja_id = $1', [loja]);
  await t.query('insert into loja_distrito (loja_id, zona) select $1, unnest($2::text[])', [loja, zonas]);
}
