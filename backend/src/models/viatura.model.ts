import type { Db } from '../types/db.types.ts';
import type { DadosLoja, Dono, PedidoViatura, Preco, ValorDia, Viatura } from '../types/garagem.types.ts';

/** Uma viatura como está guardada, ainda sem as contas da loja. "marco", "avisado" e "tendenciaDesde" só servem para os avisos. */
export type LinhaViatura = Omit<Viatura, 'contas'> & { marco: number; avisado: number | null; proximoAviso: string | null; tendenciaDesde: string | null };

const DIA = (c: string) => `to_char(${c}, 'YYYY-MM-DD')`;
const VALOR = (ordem: 'asc' | 'desc') => `lateral (select mercado, ${DIA('dia')} dia from viatura_valor where viatura_id = v.id and mercado is not null order by viatura_valor.dia ${ordem} limit 1)`;
const LER = `select v.*, ${DIA('v.entrada_em')} entrada, ${DIA('v.proximo_aviso')} proximo, ${DIA('v.tendencia_desde')} t_desde, p.mercado p_mercado, p.dia p_dia, a.mercado a_mercado, a.dia a_dia, (select ${DIA('max(dia)')} from viatura_valor where viatura_id = v.id) medido
  from viatura v left join ${VALOR('asc')} p on true left join ${VALOR('desc')} a on true`;
const num = (v: any): number | null => (v === null ? null : Number(v));
const preco = (mercado: any, dia: any): Preco | null => (mercado === null ? null : { dia, mercado: Number(mercado) });
const tratar = (l: any): LinhaViatura => ({
  id: l.id, criadaEm: new Date(l.criada_em).toISOString(), consulta: l.consulta_id, nome: l.nome, marca: l.marca, modelo: l.modelo, ano: l.ano, ...(l.ano_min && { anoMin: l.ano_min }), ...(l.ano_max && { anoMax: l.ano_max }), km: l.km, combustivel: l.combustivel, caixa: l.caixa, aviso: l.aviso,
  primeiro: preco(l.p_mercado, l.p_dia), atual: preco(l.a_mercado, l.a_dia), medidoEm: l.medido, marco: l.marco, avisado: num(l.avisado), proximoAviso: l.proximo, tendencia: l.tendencia, tendenciaDesde: l.t_desde,
  loja: l.loja_id && { entradaEm: l.entrada, precoCompra: num(l.preco_compra), despesas: num(l.despesas), objetivo: num(l.objetivo), objetivoEm: l.objetivo_em, iva: l.iva, custoDia: num(l.custo_dia), anunciado: num(l.anunciado) },
});

/** Sempre com o dono: a garagem de outra pessoa ou de outra loja nunca aparece. */
const DELE = '(v.conta_id = $1::uuid or v.loja_id = $2::uuid)';
const chaves = (d: Dono) => [d.conta, d.loja];

export async function listarViaturas(db: Db, dono: Dono): Promise<LinhaViatura[]> {
  return (await db.query(`${LER} where ${DELE} order by v.criada_em desc, v.id`, chaves(dono))).rows.map(tratar);
}
export async function obterViatura(db: Db, dono: Dono, id: string): Promise<LinhaViatura | null> {
  const l = (await db.query(`${LER} where ${DELE} and v.id = $3`, [...chaves(dono), id])).rows[0];
  return l ? tratar(l) : null;
}
/** Null se entretanto o carro saiu da garagem, ou se quem o juntou já não é da loja. */
export async function viaturaPorConfirmar(db: Db, id: string, conta: string): Promise<{ email: string; loja: string | null; viatura: LinhaViatura } | null> {
  const c = (await db.query('select c.email, c.loja_id, d.nome_stand loja from conta c left join loja l on l.id = c.loja_id left join conta d on d.id = l.dono_id where c.id = $1', [conta])).rows[0];
  const viatura = c && await obterViatura(db, c.loja_id ? { conta: null, loja: c.loja_id } : { conta, loja: null }, id);
  return viatura ? { email: c.email, loja: c.loja, viatura } : null;
}
export async function contarViaturas(db: Db, dono: Dono): Promise<number> {
  return (await db.query(`select count(*)::int n from viatura v where ${DELE}`, chaves(dono))).rows[0].n;
}
export async function viaturaDaConsulta(db: Db, dono: Dono, consulta: string): Promise<string | undefined> {
  return (await db.query(`select v.id from viatura v where ${DELE} and v.consulta_id = $3`, [...chaves(dono), consulta])).rows[0]?.id;
}

const SEM_LOJA: DadosLoja = { entradaEm: null as never, precoCompra: null, despesas: null, objetivo: null, objetivoEm: 'euros', iva: true, custoDia: null, anunciado: null };
const COLUNAS = 'nome, marca, modelo, ano, km, combustivel, caixa, aviso, entrada_em, preco_compra, despesas, objetivo, objetivo_em, iva, custo_dia, anunciado, marco, ano_min, ano_max';
function valores({ loja, ...v }: PedidoViatura, marco: number) {
  const l = loja ?? SEM_LOJA;
  return [v.nome, v.marca, v.modelo, v.ano, v.km, v.combustivel, v.caixa, v.aviso, l.entradaEm, l.precoCompra, l.despesas, l.objetivo, l.objetivoEm, l.iva, l.custoDia, l.anunciado, marco, v.anoMin ?? null, v.anoMax ?? null];
}
const numeros = (de: number, quantos: number) => Array.from({ length: quantos }, (_, i) => `$${de + i}`).join(', ');
const DEPOIS = (aviso: string, desde: string) => `(${desde}::date + case ${aviso} when 'semanal' then interval '7 days' when 'mensal' then interval '1 month' when 'trimestral' then interval '3 months' end)::date`;

export async function gravarViatura(db: Db, dono: Dono, v: PedidoViatura, { marco, consulta = null, hoje }: { marco: number; consulta?: string | null; hoje: string }): Promise<string> {
  return (await db.query(`insert into viatura (conta_id, loja_id, consulta_id, proximo_aviso, ${COLUNAS}) values ($1, $2, $3, ${DEPOIS('$12::text', '$4')}, ${numeros(5, 19)}) returning id`,
    [...chaves(dono), consulta, hoje, ...valores(v, marco)])).rows[0].id;
}
/** O que o ficheiro da loja traz. Num carro que já lá está, só muda isso: o lucro pretendido, o custo diário e o aviso são de quem os escreveu no site. */
const DO_FICHEIRO = ['nome', 'marca', 'modelo', 'ano', 'km', 'combustivel', 'caixa', 'entrada_em', 'preco_compra', 'despesas', 'anunciado', 'marco'];
export async function gravarDoFicheiro(db: Db, dono: Dono, v: PedidoViatura, { referencia, marco }: { referencia: string; marco: number }): Promise<string> {
  // Um campo vazio no ficheiro não apaga o que já se sabia. O ano vem sempre, e fica no lugar de um intervalo.
  const juntar = (c: string) => `${c} = coalesce(excluded.${c}, viatura.${c})`;
  return (await db.query(`insert into viatura (conta_id, loja_id, referencia, ${COLUNAS}) values ($1, $2, $3, ${numeros(4, 19)}) on conflict (loja_id, referencia) where referencia is not null do update set ${DO_FICHEIRO.map(juntar).join(', ')}, ano_min = null, ano_max = null returning id`,
    [...chaves(dono), referencia, ...valores(v, marco)])).rows[0].id;
}
/** Mudar a frequência volta a contar de hoje. */
export async function alterarViatura(db: Db, dono: Dono, id: string, v: PedidoViatura, marco: number, hoje: string): Promise<boolean> {
  return (await db.query(`update viatura v set proximo_aviso = case when v.aviso is distinct from $12::text then ${DEPOIS('$12::text', '$4')} else v.proximo_aviso end, (${COLUNAS}) = row(${numeros(5, 19)}) where ${DELE} and v.id = $3 returning v.id`,
    [...chaves(dono), id, hoje, ...valores(v, marco)])).rows.length > 0;
}
export async function removerViatura(db: Db, dono: Dono, id: string): Promise<boolean> {
  return (await db.query(`delete from viatura v where ${DELE} and v.id = $3 returning v.id`, [...chaves(dono), id])).rows.length > 0;
}

/** Um valor por dia: medir outra vez no mesmo dia fica com o último. */
export async function gravarValor(db: Db, viatura: string, { dia, mercado, anuncios }: ValorDia) {
  await db.query('insert into viatura_valor (viatura_id, dia, mercado, anuncios) values ($1, $2::date, $3, $4) on conflict (viatura_id, dia) do update set mercado = excluded.mercado, anuncios = excluded.anuncios', [viatura, dia, mercado, anuncios]);
}
/** Os valores de antes eram de outro carro. */
export async function apagarValores(db: Db, viatura: string) { await db.query('delete from viatura_valor where viatura_id = $1', [viatura]); }
/** Do mais antigo para o mais recente. */
export async function listarValores(db: Db, viatura: string, quantos: number): Promise<ValorDia[]> {
  return (await db.query(`select * from (select ${DIA('dia')} dia, mercado, anuncios from viatura_valor where viatura_id = $1 order by viatura_valor.dia desc limit $2) x order by x.dia`, [viatura, quantos])).rows.map((l: any) => ({ dia: l.dia, mercado: num(l.mercado), anuncios: l.anuncios }));
}

/** Quem tem carros a medir ou avisos para dar neste dia. */
export async function donosPorTratar(db: Db, dia: string, { entreValores, marcos }: { entreValores: number; marcos: readonly number[] }): Promise<Dono[]> {
  return (await db.query(`select distinct v.conta_id conta, v.loja_id loja from viatura v where v.tendencia or v.proximo_aviso <= $1::date or exists (select 1 from viatura_lembrete l where l.viatura_id = v.id)
    or not exists (select 1 from viatura_valor x where x.viatura_id = v.id and x.dia > $1::date - $2::int)
    or exists (select 1 from unnest($3::int[]) m where m > v.marco and v.entrada_em + m <= $1::date)`, [dia, entreValores, marcos])).rows;
}
/** Tranca os carros do dono, para dois processos não darem o mesmo aviso. */
export async function trancarViaturas(t: Db, dono: Dono) { await t.query(`select 1 from viatura v where ${DELE} order by v.id for update`, chaves(dono)); }
export async function marcarAvisadas(db: Db, ids: string[], dia: string) {
  await db.query(`update viatura v set proximo_aviso = ${DEPOIS('v.aviso', '$2')}, avisado = (select mercado from viatura_valor x where x.viatura_id = v.id and x.mercado is not null order by x.dia desc limit 1) where v.id = any($1::uuid[])`, [ids, dia]);
}
export async function ligarTendencia(db: Db, dono: Dono, id: string, ligada: boolean): Promise<boolean> {
  return (await db.query(`update viatura v set tendencia = $4 where ${DELE} and v.id = $3 returning v.id`, [...chaves(dono), id, ligada])).rows.length > 0;
}
/** Daqui para a frente, compara-se com este dia. */
export async function recomecarTendencia(db: Db, ids: string[], dia: string) { await db.query('update viatura set tendencia_desde = $2::date where id = any($1::uuid[])', [ids, dia]); }
export async function gravarMarco(db: Db, id: string, marco: number) { await db.query('update viatura set marco = $2 where id = $1', [id, marco]); }

