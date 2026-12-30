import { somarDias } from '../config/datas.ts';
import { ANOS_DA_INSPECAO, DIAS_ANTES, LIGADOS, mesesDoIuc } from '../config/lembretes.ts';
import { TIPOS_LEMBRETE, type EscalaoIuc, type PedidoLembretes, type Prazo } from '../types/lembrete.types.ts';

const anoDe = (dia: string) => Number(dia.slice(0, 4));
const fimDoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
/** O mesmo dia noutro ano. O 29 de fevereiro passa para 28 nos anos que não o têm. */
export function noAno(data: string, ano: number): string {
  const dia = `${ano}${data.slice(4)}`;
  return data.endsWith('-02-29') && fimDoMes(ano, 2) !== dia ? `${ano}-02-28` : dia;
}

/** O fim do próximo mês de pagamento. No ano da matrícula, o IUC paga-se logo ao registar o carro. */
export function proximoIuc(escalao: EscalaoIuc, anoDoCarro: number | null, hoje: string): string | null {
  // Três anos chegam: o deste ano pode já ter passado, e o seguinte pode ser o da matrícula.
  return [0, 1, 2].map(n => anoDe(hoje) + n).filter(a => anoDoCarro === null || a > anoDoCarro)
    .flatMap(a => mesesDoIuc(a, escalao).map(m => fimDoMes(a, m))).find(d => d >= hoje) ?? null;
}
export function proximaInspecao(matricula: string, hoje: string): string {
  const em = (anos: number) => noAno(matricula, anoDe(matricula) + anos), ultimo = ANOS_DA_INSPECAO.at(-1)!;
  const marcada = ANOS_DA_INSPECAO.map(em).find(d => d >= hoje);
  if (marcada) return marcada;
  const anos = Math.max(ultimo + 1, anoDe(hoje) - anoDe(matricula));
  return em(anos) >= hoje ? em(anos) : em(anos + 1);
}
export function proximoSeguro(data: string, hoje: string): string {
  if (data >= hoje) return data;
  const este = noAno(data, anoDe(hoje));
  return este >= hoje ? este : noAno(data, anoDe(hoje) + 1);
}

/** O próximo prazo de cada lembrete ligado, do mais perto para o mais longe. */
export function proximosPrazos({ iuc, inspecao, seguro }: PedidoLembretes, ano: number | null, hoje: string): Prazo[] {
  const m = inspecao?.matricula ?? null, marcada = inspecao?.data && inspecao.data >= hoje ? inspecao.data : null;
  const dias = { iuc: iuc && proximoIuc(iuc, m ? anoDe(m) : ano, hoje), inspecao: marcada ?? (m && proximaInspecao(m, hoje)), seguro: seguro && proximoSeguro(seguro, hoje) };
  return TIPOS_LEMBRETE.flatMap(tipo => (LIGADOS[tipo] && dias[tipo] ? [{ tipo, dia: dias[tipo] }] : [])).sort((a, b) => a.dia.localeCompare(b.dia));
}
/** "2027-10-31:30": o aviso dos 30 dias desse prazo. Null se ainda falta muito. */
export function avisoDe({ tipo, dia }: Prazo, hoje: string): string | null {
  const antes = DIAS_ANTES[tipo].filter(n => dia <= somarDias(hoje, n));
  return antes.length ? `${dia}:${Math.min(...antes)}` : null;
}
