import type { ConsultaLoja } from '../types/loja.types.ts';
import type { Consulta, ConsultaVista, PedidoConsulta, ResultadoConsulta, VistoConsulta } from '../types/consulta.types.ts';
import type { Db } from '../types/db.types.ts';

const tratar = (l: any): Consulta => ({ id: l.id, tipo: 'avaliacao', ...l.pedido, ...l.resultado, feitaEm: new Date(l.feita_em).toISOString(), partilhadaEm: l.partilhada_em && new Date(l.partilhada_em).toISOString() });

export async function listarConsultas(db: Db, contaId: string): Promise<Consulta[]> {
  return (await db.query('select id, pedido, resultado, feita_em, partilhada_em from consulta where conta_id = $1 order by feita_em desc', [contaId])).rows.map(tratar);
}

/** Só se for desta conta, da loja indicada, ou se alguém a tiver partilhado numa conversa em que esta conta está. O resultado inteiro não vai na lista, que ficava pesada. */
export async function obterConsulta(db: Db, { contaId, daLoja, noChat }: { contaId: string; daLoja: string | null; noChat: string | null }, id: string): Promise<ConsultaVista | null> {
  const l = (await db.query(`select id, pedido, resultado, visto, feita_em, partilhada_em from consulta where id = $2 and (conta_id = $1 or loja_id = $3::uuid or exists (select 1 from mensagem m join conversa v on v.id = m.conversa_id join participante p on p.conversa_id = v.id
    where m.consulta_id = consulta.id and m.apagada_em is null and v.loja_id = $4::uuid and p.conta_id = $1 and p.saiu_em is null and m.id > p.desde))`, [contaId, id, daLoja, noChat])).rows[0];
  return l ? { ...tratar(l), visto: l.visto } : null;
}

/** As consultas feitas na loja, com quem as fez. O que cada um fez antes de entrar não vem. */
export async function listarConsultasLoja(db: Db, lojaId: string, colaborador: string | undefined, pagina: number, quantas: number): Promise<{ consultas: ConsultaLoja[]; total: number }> {
  const filtro = 'q.loja_id = $1 and ($2::uuid is null or q.conta_id = $2::uuid)', valores = [lojaId, colaborador ?? null];
  const [linhas, n] = await Promise.all([
    db.query(`select q.id, q.pedido, q.resultado, q.feita_em, q.partilhada_em, c.id autor_id, c.nome autor from consulta q join conta c on c.id = q.conta_id where ${filtro} order by q.feita_em desc, q.id limit $3 offset $4`, [...valores, quantas, (pagina - 1) * quantas]),
    db.query(`select count(*)::int n from consulta q where ${filtro}`, valores),
  ]);
  return { total: n.rows[0].n, consultas: linhas.rows.map((l: any) => ({ ...tratar(l), autor: { id: l.autor_id, nome: l.autor } })) };
}

/** O que faz de duas consultas do mesmo dia a mesma: 1 resultado, 1 linha. */
function identidade(p: PedidoConsulta): unknown {
  // Na calculadora cada valor que muda refaz as contas: conta o carro, e ficam as últimas contas.
  if (p.tipo === 'calculadora') { const { marca, modelo, ano, km, combustivel, caixa } = p.entrada; return { tipo: p.tipo, carro: { marca, modelo, ano, km, combustivel, caixa } }; }
  // Comparar A com B é o mesmo que comparar B com A.
  if (p.tipo === 'comparacao') return { tipo: p.tipo, modelos: p.modelos.map(m => JSON.stringify(m)).sort() };
  return { entrada: p.entrada, contas: p.contas };
}

/** Ficam todas, até a pessoa as apagar. Repetir a mesma consulta no mesmo dia atualiza a que já existe; noutro dia é outra, para não se perder o que se viu antes. */
export async function guardarConsulta(db: Db, { contaId, lojaId }: { contaId: string; lojaId: string | null }, p: PedidoConsulta, r: ResultadoConsulta, visto: VistoConsulta, dia: string): Promise<Consulta> {
  const linha = (await db.query(`insert into consulta (conta_id, pedido, resultado, chave, visto, loja_id) values ($1, $2::jsonb, $3::jsonb, md5($4::jsonb::text) || ':' || $6::text, $5::jsonb, $7)
    on conflict (conta_id, chave) do update set pedido = excluded.pedido, resultado = excluded.resultado, visto = excluded.visto, loja_id = excluded.loja_id, feita_em = now()
    returning id, pedido, resultado, feita_em, partilhada_em`, [contaId, JSON.stringify(p), JSON.stringify(r), JSON.stringify(identidade(p)), JSON.stringify(visto), dia, lojaId])).rows[0];
  return tratar(linha);
}

/** Só apaga se for desta conta. Sem id, apaga todas. */
export async function apagarConsultas(db: Db, contaId: string, id?: string) {
  await db.query('delete from consulta where conta_id = $1 and ($2::uuid is null or id = $2::uuid)', [contaId, id ?? null]);
}

/** Só se for desta conta. Partilhar outra vez não muda a data. */
export async function marcarPartilhada(db: Db, contaId: string, id: string): Promise<Consulta | null> {
  const l = (await db.query('update consulta set partilhada_em = coalesce(partilhada_em, now()) where conta_id = $1 and id = $2 returning id, pedido, resultado, feita_em, partilhada_em', [contaId, id])).rows[0];
  return l ? tratar(l) : null;
}
