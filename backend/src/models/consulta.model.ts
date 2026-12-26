import type { Consulta, ConsultaVista, PedidoConsulta, ResultadoConsulta, VistoConsulta } from '../types/consulta.types.ts';
import type { Db } from '../types/db.types.ts';

const tratar = (l: any): Consulta => ({ id: l.id, tipo: 'avaliacao', ...l.pedido, ...l.resultado, feitaEm: new Date(l.feita_em).toISOString() });

export async function listarConsultas(db: Db, contaId: string): Promise<Consulta[]> {
  return (await db.query('select id, pedido, resultado, feita_em from consulta where conta_id = $1 order by feita_em desc', [contaId])).rows.map(tratar);
}

/** Só se for desta conta. O resultado inteiro não vai na lista, que ficava pesada. */
export async function obterConsulta(db: Db, contaId: string, id: string): Promise<ConsultaVista | null> {
  const l = (await db.query('select id, pedido, resultado, visto, feita_em from consulta where conta_id = $1 and id = $2', [contaId, id])).rows[0];
  return l ? { ...tratar(l), visto: l.visto } : null;
}

/** O que faz de duas consultas a mesma: 1 resultado, 1 linha. */
function identidade(p: PedidoConsulta): unknown {
  // Na calculadora cada valor que muda refaz as contas: conta o carro, e ficam as últimas contas.
  if (p.tipo === 'calculadora') { const { marca, modelo, ano, km, combustivel, caixa } = p.entrada; return { tipo: p.tipo, carro: { marca, modelo, ano, km, combustivel, caixa } }; }
  // Comparar A com B é o mesmo que comparar B com A.
  if (p.tipo === 'comparacao') return { tipo: p.tipo, modelos: p.modelos.map(m => JSON.stringify(m)).sort() };
  // Sem "tipo", para bater certo com as consultas guardadas antes de ele existir.
  return { entrada: p.entrada, contas: p.contas };
}

/** Repetir a mesma consulta atualiza a que já existe, em vez de encher a lista. */
export async function guardarConsulta(db: Db, contaId: string, p: PedidoConsulta, r: ResultadoConsulta, visto: VistoConsulta, maximo: number): Promise<Consulta> {
  const linha = (await db.query(`insert into consulta (conta_id, pedido, resultado, chave, visto) values ($1, $2::jsonb, $3::jsonb, md5($4::jsonb::text), $5::jsonb)
    on conflict (conta_id, chave) do update set pedido = excluded.pedido, resultado = excluded.resultado, visto = excluded.visto, feita_em = now()
    returning id, pedido, resultado, feita_em`, [contaId, JSON.stringify(p), JSON.stringify(r), JSON.stringify(identidade(p)), JSON.stringify(visto)])).rows[0];
  await db.query('delete from consulta where id in (select id from consulta where conta_id = $1 order by feita_em desc offset $2::int)', [contaId, maximo]);
  return tratar(linha);
}

/** Só apaga se for desta conta. Sem id, apaga todas. */
export async function apagarConsultas(db: Db, contaId: string, id?: string) {
  await db.query('delete from consulta where conta_id = $1 and ($2::uuid is null or id = $2::uuid)', [contaId, id ?? null]);
}
