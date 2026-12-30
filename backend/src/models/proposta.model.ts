import { PROPOSTA_DIAS } from '../config/propostas.ts';
import type { Db } from '../types/db.types.ts';
import type { CarroProposto, PedidoProposta, Proposta, PropostaPublica } from '../types/proposta.types.ts';

const HOJE = `(now() at time zone 'Europe/Lisbon')::date`, DIA = `to_char(p.valida_ate, 'YYYY-MM-DD') valida_ate`;
const numero = (v: any) => (v === null ? null : Number(v));
const iso = (d: any) => (d ? new Date(d).toISOString() : null);

export async function inserirProposta(db: Db, consulta: string, codigo: string, p: PedidoProposta & { operacao: string; carro: CarroProposto }): Promise<string> {
  return (await db.query(`insert into proposta (consulta_id, codigo, operacao, carro, preco, cliente, cliente_email, mensagem, preco_de, valida_ate) values ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, ${HOJE} + $10::int) returning id`,
    [consulta, codigo, p.operacao, JSON.stringify(p.carro), p.preco, p.cliente, p.email, p.mensagem, p.precoDe, p.dias])).rows[0].id;
}
/** Da mais recente para a mais antiga. */
export async function listarPropostas(db: Db, consulta: string): Promise<Proposta[]> {
  return (await db.query(`select p.*, ${DIA}, case when p.desativada_em is not null then 'desativada' when p.valida_ate < ${HOJE} then 'expirada' else 'valida' end estado from proposta p where p.consulta_id = $1 order by p.criada_em desc, p.id`, [consulta])).rows
    .map((l: any): Proposta => ({ id: l.id, codigo: l.codigo, cliente: l.cliente, email: l.cliente_email, enviadaEm: iso(l.enviada_em), precoDe: numero(l.preco_de), preco: Number(l.preco), validaAte: l.valida_ate, criadaEm: iso(l.criada_em)!, estado: l.estado }));
}
export async function desativarProposta(db: Db, consulta: string, id: string) {
  await db.query('update proposta set desativada_em = coalesce(desativada_em, now()) where id = $2 and consulta_id = $1', [consulta, id]);
}

/** Uma consulta cancelada, uma loja que já não existe ou alguém que saiu dela param as propostas. As colunas são só as que o cliente pode ver. */
const ABERTA = `select p.operacao, p.carro, p.preco_de, p.preco, p.cliente, p.mensagem, p.criada_em, ${DIA}, p.valida_ate < ${HOJE} expirada, d.nome_stand loja, c.nome vendedor, c.email contacto, exists(select 1 from atendimento a where a.consulta_id = q.id) pedido
  from proposta p join consulta q on q.id = p.consulta_id join conta c on c.id = q.conta_id join loja l on l.id = q.loja_id join conta d on d.id = l.dono_id
  where p.desativada_em is null and q.cancelada_em is null and p.valida_ate + ${PROPOSTA_DIAS} >= ${HOJE}`;
const tratar = (l: any): PropostaPublica => ({ operacao: l.operacao, carro: l.carro, precoDe: numero(l.preco_de), preco: Number(l.preco), cliente: l.cliente, mensagem: l.mensagem, criadaEm: iso(l.criada_em)!, validaAte: l.valida_ate, expirada: l.expirada, loja: l.loja, vendedor: l.vendedor, contacto: l.contacto, pedido: l.pedido });
export async function lerProposta(db: Db, codigo: string): Promise<PropostaPublica | null> {
  const l = (await db.query(`${ABERTA} and p.codigo = $1`, [codigo])).rows[0];
  return l ? tratar(l) : null;
}
/** Null se já seguiu, se não tem email ou se entretanto deixou de valer. */
export async function propostaPorEnviar(db: Db, id: string): Promise<{ codigo: string; email: string; proposta: PropostaPublica } | null> {
  const p = (await db.query('select codigo, cliente_email from proposta where id = $1 and enviada_em is null and cliente_email is not null', [id])).rows[0], proposta = p && await lerProposta(db, p.codigo);
  return proposta && !proposta.expirada ? { codigo: p.codigo, email: p.cliente_email, proposta } : null;
}
export async function marcarEnviada(db: Db, id: string) { await db.query('update proposta set enviada_em = now() where id = $1', [id]); }

export async function apagarEmailsDeClientes(db: Db) {
  await db.query(`update proposta p set cliente_email = null where cliente_email is not null and valida_ate + ${PROPOSTA_DIAS} < ${HOJE}`);
}
