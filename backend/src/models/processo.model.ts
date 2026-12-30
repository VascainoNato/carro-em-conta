import type { Db } from '../types/db.types.ts';
import type { Veredicto } from '../types/simulacao.types.ts';
import type { ContasLojista } from '../types/consulta.types.ts';
import type { Acao, EstadoNoQuadro, EventoProcesso, MotivoPerda, Pontos, Preco, Processo } from '../types/processo.types.ts';
import type { Consulta } from '../types/consulta.types.ts';
import { A_TRATAR } from '../config/solicitacoes.ts';
import { passoDe } from '../config/processos.ts';
import { tratar } from './consulta.model.ts';
import { COM_COLUNA } from './quadro.model.ts';

/** O que está gravado. O que cada pessoa pode fazer decide-se depois. */
export interface LinhaProcesso { consulta: Consulta; valorInicial: number | null; autor: { id: string; nome: string }; processo: Omit<Processo, 'acoes' | 'destinos'>; /** O pedido de cliente a que responde. */ pedido: string | null; corrigidas: ContasLojista | null; /** Alguém já corrigiu ou aprovou o valor. */ fixado: boolean }

const numero = (v: any) => (v === null || v === undefined ? null : Number(v));
/** As simulações ficam fora do quadro até a loja responder com elas. Ao comprar, conta o preço pedido e, sem ele, o que a lista mostra. */
const LINHA = `select q.id, q.numero, q.nome, q.pedido, q.resultado, q.feita_em, q.partilhada_em, c.id autor_id, c.nome autor, coalesce(p.estado, 'consulta') no_quadro, coalesce(p.versao, 0) versao,
    coalesce(p.mudou_em, q.feita_em) desde, p.contas corrigidas, p.valor corrigido, p.veredicto novo_veredicto, p.aprovada_em, p.preco_final, p.motivo, p.coluna_id, p.posicao, p.minimo, p.pedido pontos, qc.nome coluna_nome,
    (select a.solicitacao_id from atendimento a join solicitacao s on s.id = a.solicitacao_id where a.consulta_id = q.id and a.estado = any('{${A_TRATAR.join(',')}}'::text[]) and s.estado <> 'encerrada') pedido_de,
    case when coalesce(q.pedido->'contas'->>'operacao', q.pedido->'entrada'->>'operacao') = 'comprar' and coalesce(q.preco_ate, p.valor, q.valor) > c.limite_compra then c.limite_compra end acima
  from consulta q join conta c on c.id = q.conta_id left join processo p on p.consulta_id = q.id ${COM_COLUNA}
  where q.loja_id = $1 and q.cancelada_em is null and q.tipo_lista <> 'comparar' and q.atendimento_id is null`;

function montar(l: any): LinhaProcesso {
  const base = tratar(l) as Exclude<Consulta, { tipo: 'comparacao' }>, valor = numero(l.corrigido);
  const consulta = { ...base, ...(l.corrigidas && { contas: l.corrigidas }), ...(valor !== null && { valor, veredicto: l.novo_veredicto }) } as Consulta;
  return {
    consulta, valorInicial: base.valor, autor: { id: l.autor_id, nome: l.autor }, corrigidas: l.corrigidas, fixado: valor !== null, pedido: l.pedido_de,
    processo: { estado: l.no_quadro, versao: l.versao, desde: new Date(l.desde).toISOString(), aprovada: l.aprovada_em !== null, precoFinal: numero(l.preco_final), motivo: l.motivo, acimaDoLimite: numero(l.acima), posicao: l.posicao, minimo: numero(l.minimo), pedido: l.no_quadro === 'alteracoes' ? l.pontos : null, coluna: l.coluna_id, passo: passoDe(l.no_quadro, l.coluna_nome) },
  };
}

/** "pessoa" a null são todas. "dias" a null é desde sempre. O que espera pelo gerente vem do mais antigo para o mais recente; o resto, ao contrário. */
export async function listarProcessos(db: Db, lojaId: string, f: { estados: EstadoNoQuadro[]; /** Só para as colunas da loja. */ coluna?: string | null; pessoa: string | null; dias: number | null; quantos: number }): Promise<{ linhas: LinhaProcesso[]; total: number }> {
  const sentido = f.estados.includes('avaliacao') ? 'asc' : 'desc';
  const { rows } = await db.query(`select x.*, count(*) over ()::int total from (${LINHA}) x where x.no_quadro = any($2::text[]) and ($3::uuid is null or x.autor_id = $3::uuid) and ($4::int is null or x.desde > now() - make_interval(days => $4::int)) and ($6::uuid is null or x.coluna_id = $6::uuid)
    order by x.desde ${sentido}, x.id limit $5`, [lojaId, f.estados, f.pessoa, f.dias, f.quantos, f.coluna ?? null]);
  return { linhas: rows.map(montar), total: rows[0]?.total ?? 0 };
}

/** Undefined se não for desta loja, estiver cancelada ou for uma comparação. */
export async function obterProcesso(db: Db, lojaId: string, id: string): Promise<LinhaProcesso | undefined> {
  const l = (await db.query(`${LINHA} and q.id = $2`, [lojaId, id])).rows[0];
  return l && montar(l);
}
/** Enquanto a transação durar, mais ninguém muda esta consulta. */
export async function trancarConsulta(db: Db, id: string) {
  await db.query('select 1 from consulta where id = $1 for update', [id]);
}

export interface NovoEstado { estado: EstadoNoQuadro; coluna: string | null; contas: ContasLojista | null; valor: number | null; veredicto: Veredicto | null; aprovada: boolean; precoFinal: number | null; motivo: MotivoPerda | null; posicao: Preco | null; minimo: number | null; pedido: Pontos | null }
export async function gravarProcesso(db: Db, lojaId: string, id: string, p: NovoEstado) {
  const json = (v: unknown) => (v === null ? null : JSON.stringify(v));
  await db.query(`insert into processo (consulta_id, loja_id, estado, contas, valor, veredicto, aprovada_em, preco_final, motivo, coluna_id, posicao, minimo, pedido) values ($1, $2, $3, $4::jsonb, $5, $6::jsonb, case when $7::boolean then now() end, $8, $9, $10, $11::jsonb, $12, $13::jsonb)
    on conflict (consulta_id) do update set estado = excluded.estado, contas = excluded.contas, valor = excluded.valor, veredicto = excluded.veredicto, aprovada_em = case when $7::boolean then coalesce(processo.aprovada_em, now()) end,
      preco_final = excluded.preco_final, motivo = excluded.motivo, coluna_id = excluded.coluna_id, posicao = excluded.posicao, minimo = excluded.minimo, pedido = excluded.pedido, versao = processo.versao + 1, mudou_em = now()`, [id, lojaId, p.estado, json(p.contas), p.valor, json(p.veredicto), p.aprovada, p.precoFinal, p.motivo, p.coluna, json(p.posicao), p.minimo, json(p.pedido)]);
  // Fica congelada: fazer a mesma consulta outra vez, no mesmo dia, passa a criar uma nova.
  await db.query(`update consulta set chave = chave || ':processo-' || id where id = $1 and position(':processo-' in chave) = 0`, [id]);
}

export async function gravarEvento(db: Db, id: string, e: { conta: string; acao: Acao; mensagem: string | null; dados: EventoProcesso['dados'] }) {
  await db.query('insert into processo_evento (consulta_id, conta_id, acao, mensagem, dados) values ($1, $2, $3, $4, $5::jsonb)', [id, e.conta, e.acao, e.mensagem, JSON.stringify(e.dados)]);
}
/** Do mais recente para o mais antigo. */
export async function listarEventos(db: Db, id: string): Promise<EventoProcesso[]> {
  return (await db.query('select e.id, e.acao, e.mensagem, e.dados, e.criado_em, c.nome quem from processo_evento e left join conta c on c.id = e.conta_id where e.consulta_id = $1 order by e.id desc', [id])).rows
    .map((l: any) => ({ id: Number(l.id), acao: l.acao, quem: l.quem, quando: new Date(l.criado_em).toISOString(), mensagem: l.mensagem, dados: l.dados }));
}
/** Quem pediu as últimas alterações, se ainda estiver na loja. */
export async function quemPediuAlteracoes(db: Db, lojaId: string, id: string): Promise<string | null> {
  return (await db.query(`select c.id from processo_evento e left join conta c on c.id = e.conta_id and c.loja_id = $1 where e.consulta_id = $2 and e.acao = 'devolver' order by e.id desc limit 1`, [lojaId, id])).rows[0]?.id ?? null;
}
