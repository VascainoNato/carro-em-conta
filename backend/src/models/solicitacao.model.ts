import type { Db } from '../types/db.types.ts';
import type { Local } from '../types/local.types.ts';
import type { Fatia } from '../types/pagina.types.ts';
import { FASES_ATENDIMENTO } from '../types/solicitacao.types.ts';
import type { CarroPedido, EstadoSolicitacao, FiltroQuadroPedidos, FiltroSolicitacoes, Solicitacao, StandAvisado } from '../types/solicitacao.types.ts';
import { saltar } from '../hooks/pagina.hook.ts';

/** Cada loja e os distritos que atende. Enquanto não escolher nenhum, é o da morada do stand. */
export const LOJAS = `(select l.id, coalesce((select array_agg(d.zona) from loja_distrito d where d.loja_id = l.id), array[m.zona]) zonas
  from loja l join conta c on c.id = l.dono_id join concelho m on m.codigo = c.concelho_codigo)`;
/** Se a pessoa e a loja têm algum distrito em comum. */
export const EM_COMUM = '(s.zonas is null or s.zonas && l.zonas)';

const LER = `select s.id, s.consulta_id consulta, k.numero, s.operacao, s.carro, k.prazo, s.zonas, s.estado, s.criada_em, s.mudou_em,
    (select count(*)::int from atendimento a where a.solicitacao_id = s.id) stands,
    (select coalesce(json_agg(json_build_object('id', a.id, 'stand', d.nome_stand, 'concelho', m.nome, 'fase', a.estado, 'desde', a.mudou_em, 'proposta', p.proposta, 'conversa', (select id from conversa where atendimento_id = a.id)) order by a.mudou_em desc, a.id), '[]')
      from atendimento a join loja l on l.id = a.loja_id join conta d on d.id = l.dono_id join concelho m on m.codigo = d.concelho_codigo
      left join lateral (select json_build_object('codigo', o.codigo, 'precoDe', o.preco_de, 'preco', o.preco, 'validaAte', to_char(o.valida_ate, 'YYYY-MM-DD')) proposta from proposta o join consulta q on q.id = o.consulta_id
        where o.consulta_id = a.consulta_id and o.desativada_em is null and q.cancelada_em is null order by o.criada_em desc, o.id limit 1) p on true
      where a.solicitacao_id = s.id and a.estado = any('{${FASES_ATENDIMENTO.join(',')}}'::text[])) respostas, s.estado <> 'encerrada' and s.perguntada_em > s.confirmada_em perguntar
  from solicitacao s join consulta k on k.id = s.consulta_id`;
const tratar = (l: any): Solicitacao => ({
  id: l.id, consulta: l.consulta, numero: l.numero, operacao: l.operacao, carro: l.carro, prazo: l.prazo, zonas: l.zonas, estado: l.estado,
  criadaEm: new Date(l.criada_em).toISOString(), mudouEm: new Date(l.mudou_em).toISOString(), stands: l.stands, respostas: l.respostas.map((r: any) => ({ ...r, desde: new Date(r.desde).toISOString() })), perguntar: l.perguntar === true,
});

export async function zonaDaConta(db: Db, conta: string): Promise<string> {
  return (await db.query('select m.zona from conta c join concelho m on m.codigo = c.concelho_codigo where c.id = $1', [conta])).rows[0].zona;
}
/** A quantos stands chegaria um pedido feito agora. */
export async function contarStands(db: Db, zonas: string[] | null): Promise<number> {
  return (await db.query(`select count(*)::int n from ${LOJAS} l where $1::text[] is null or l.zonas && $1::text[]`, [zonas])).rows[0].n;
}

/** Tranca a conta: dois cliques seguidos não fazem dois pedidos. Diz quantos já fez hoje. */
export async function trancarSolicitacoes(t: Db, conta: string): Promise<number> {
  await t.query('select 1 from conta where id = $1 for update', [conta]);
  return (await t.query("select count(*)::int n from solicitacao where conta_id = $1 and criada_em > now() - interval '1 day'", [conta])).rows[0].n;
}
/** A que ainda não foi encerrada, para esta consulta ou para o mesmo carro. */
export async function porEncerrar(db: Db, conta: string, onde: { consulta: string } | { marca: string; modelo: string | null; operacao: string }): Promise<Solicitacao | null> {
  const [filtro, valores] = 'consulta' in onde ? ['s.consulta_id = $2', [onde.consulta]] : ["lower(s.carro->>'marca') = lower($2) and lower(s.carro->>'modelo') is not distinct from lower($3::text) and s.operacao = $4", [onde.marca, onde.modelo, onde.operacao]];
  const l = (await db.query(`${LER} where s.conta_id = $1 and s.estado <> 'encerrada' and ${filtro} limit 1`, [conta, ...valores as (string | null)[]])).rows[0];
  return l ? tratar(l) : null;
}
export async function temPorEncerrar(db: Db, conta: string): Promise<boolean> {
  return (await db.query("select exists(select 1 from solicitacao where conta_id = $1 and estado <> 'encerrada') tem", [conta])).rows[0].tem;
}

export async function gravarSolicitacao(t: Db, s: { conta: string; consulta: string; operacao: string; carro: CarroPedido; zonas: string[] | null; local: Local }): Promise<string> {
  return (await t.query(`insert into solicitacao (conta_id, consulta_id, operacao, carro, zonas, precisao, latitude, longitude, concelho_codigo)
    select $1, $2, $3, $4::jsonb, $5::text[], $6, $7, $8, concelho_codigo from conta where id = $1 returning id`, [s.conta, s.consulta, s.operacao, JSON.stringify(s.carro), s.zonas, s.local.precisao, s.local.ponto?.[0] ?? null, s.local.ponto?.[1] ?? null])).rows[0].id;
}
/** Se a pessoa autorizou que os stands vissem o local e o primeiro nome. Nos pedidos mais antigos, só tinha autorizado o concelho. */
export async function mostraNome(t: Db, id: string): Promise<boolean> { return (await t.query('select precisao is not null sim from solicitacao where id = $1', [id])).rows[0].sim; }
/** Encerrado o pedido, o nome sai também do sino das lojas. */
export async function tirarNomeDosAvisos(t: Db, id: string) {
  await t.query("update notificacao set dados = dados - 'nome' where tipo in ('solicitacao-nova', 'pedido-atribuido') and dados->>'solicitacao' = $1", [id]);
}
/** Entrega uma solicitação aberta às lojas que ainda não a tinham. Devolve só essas. */
export async function entregar(t: Db, id: string): Promise<string[]> {
  return (await t.query(`insert into atendimento (solicitacao_id, loja_id) select s.id, l.id from solicitacao s join ${LOJAS} l on ${EM_COMUM}
    where s.id = $1 and s.estado = 'aberta' on conflict do nothing returning loja_id`, [id])).rows.map(l => l.loja_id);
}
/** Quem trata dos pedidos em cada loja. "email" é false para quem os desligou e para os stands que receberam há pouco tempo o mesmo pedido desta pessoa. */
export async function quemAvisar(t: Db, id: string, lojas: string[], funcoes: string[], dias: number): Promise<StandAvisado[]> {
  return (await t.query(`select c.loja_id loja, json_agg(json_build_object('id', c.id, 'email', c.emails_pedidos and not exists (
        select 1 from atendimento a join solicitacao o on o.id = a.solicitacao_id where a.loja_id = c.loja_id and o.id <> s.id and o.conta_id = s.conta_id and o.operacao = s.operacao
          and lower(o.carro->>'marca') = lower(s.carro->>'marca') and lower(o.carro->>'modelo') is not distinct from lower(s.carro->>'modelo') and a.criado_em > now() - make_interval(days => $4::int)))) contas
    from conta c cross join solicitacao s where s.id = $1 and c.loja_id = any($2::uuid[]) and c.suspensa_em is null and c.tipo = any($3::text[]) group by c.loja_id`, [id, lojas, funcoes, dias])).rows;
}

export async function obterSolicitacao(db: Db, conta: string, id: string): Promise<Solicitacao | null> {
  const l = (await db.query(`${LER} where s.conta_id = $1 and s.id = $2`, [conta, id])).rows[0];
  return l ? tratar(l) : null;
}
/** As que ainda estão a decorrer primeiro. */
export async function listarSolicitacoes(db: Db, conta: string, f: FiltroSolicitacoes & Fatia): Promise<{ linhas: Solicitacao[]; total: number }> {
  const dia = (n: string) => `(${n}::date)::timestamp at time zone 'Europe/Lisbon'`, v = [conta, f.estado ?? null, f.operacao ?? null, f.dataMin ?? null, f.dataMax ?? null];
  const onde = `where s.conta_id = $1 and ($2::text is null or s.estado = $2) and ($3::text is null or s.operacao = $3) and ($4::text is null or s.criada_em >= ${dia('$4')}) and ($5::text is null or s.criada_em < ${dia('($5::date + 1)')})`;
  const [linhas, total] = await Promise.all([
    db.query(`${LER} ${onde} order by s.estado = 'encerrada', s.criada_em desc, s.id limit $6::int offset $7::int`, [...v, f.porPagina, saltar(f)]),
    db.query(`select count(*)::int n from solicitacao s ${onde}`, v),
  ]);
  return { linhas: linhas.rows.map(tratar), total: total.rows[0].n };
}

/** As mais recentes, sem páginas: para o quadro. */
export async function solicitacoesDoQuadro(db: Db, conta: string, f: FiltroQuadroPedidos, quantas: number): Promise<Solicitacao[]> {
  return (await db.query(`${LER} where s.conta_id = $1 and ($2::text is null or s.operacao = $2) and ($3::int is null or s.criada_em > now() - make_interval(days => $3::int))
    order by s.criada_em desc, s.id limit $4::int`, [conta, f.operacao ?? null, f.dias ?? null, quantas])).rows.map(tratar);
}

/** Só muda se ainda estiver no estado de que se partiu: dois separadores abertos não se contradizem. */
export async function mudarEstado(t: Db, conta: string, id: string, de: EstadoSolicitacao, para: EstadoSolicitacao): Promise<boolean> {
  return (await t.query('update solicitacao set estado = $4, mudou_em = now(), confirmada_em = now() where conta_id = $1 and id = $2 and estado = $3 returning id', [conta, id, de, para])).rows.length > 0;
}
export async function confirmarInteresse(db: Db, conta: string, id: string): Promise<boolean> {
  return (await db.query("update solicitacao set confirmada_em = now() where conta_id = $1 and id = $2 and estado <> 'encerrada' returning id", [conta, id])).rows.length > 0;
}
/** Marca e diz a quem perguntar. Só se pergunta uma vez, até a pessoa responder. */
export async function marcarPerguntadas(t: Db, dias: number): Promise<{ id: string; conta: string; operacao: 'comprar' | 'vender'; carro: CarroPedido }[]> {
  return (await t.query(`update solicitacao set perguntada_em = now() where estado <> 'encerrada' and confirmada_em < now() - make_interval(days => $1::int) and (perguntada_em is null or perguntada_em < confirmada_em)
    returning id, conta_id conta, operacao, carro`, [dias])).rows;
}

/** O carro e o concelho ficam escritos no sino das lojas, e o nome nas propostas que lhe fizeram: sem a conta, também saem de lá. Usar antes de a apagar. */
export async function apagarRastoDosPedidos(db: Db, conta: string) {
  await db.query(`update proposta p set cliente = 'Cliente', cliente_email = null, mensagem = null, desativada_em = coalesce(desativada_em, now()) from atendimento a join solicitacao s on s.id = a.solicitacao_id where s.conta_id = $1 and p.consulta_id = a.consulta_id`, [conta]);
  await db.query("delete from notificacao n using conversa v, atendimento a, solicitacao s where n.dados->>'conversa' = v.id::text and a.id = v.atendimento_id and s.id = a.solicitacao_id and s.conta_id = $1", [conta]);
  await db.query("delete from notificacao n using solicitacao s where s.conta_id = $1 and n.dados->>'solicitacao' = s.id::text", [conta]);
}

export async function lerEmailsPedidos(db: Db, conta: string): Promise<boolean> { return (await db.query('select emails_pedidos e from conta where id = $1', [conta])).rows[0].e; }
export async function gravarEmailsPedidos(db: Db, conta: string, e: boolean) { await db.query('update conta set emails_pedidos = $2 where id = $1', [conta, e]); }
