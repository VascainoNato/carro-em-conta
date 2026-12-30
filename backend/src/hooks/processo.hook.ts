import { DESCONTO_PADRAO } from '../config/regras.ts';
import type { Consulta, ContasCalculadora, ContasLojista } from '../types/consulta.types.ts';
import type { ContasEmUso, CorrecaoContas, Pontos } from '../types/processo.types.ts';
import type { EntradaSimulacao } from '../types/simulacao.types.ts';

/** Uma consulta de um só carro: as comparações não têm processo. */
export type ConsultaDeCarro = Exclude<Consulta, { tipo: 'comparacao' }>;
export const operacaoDe = (c: ConsultaDeCarro) => c.contas?.operacao ?? c.entrada.operacao;
export const medianaDe = (c: ConsultaDeCarro) => (c.tipo === 'calculadora' && c.contas?.mediana) || c.mercado;
export const precoDe = (c: ConsultaDeCarro) => (c.contas ? c.contas.preco : c.entrada.preco) ?? null;
export const profissional = (c: ConsultaDeCarro) => !(c.tipo === 'calculadora' && c.contas?.perfil === 'particular');

/** As contas de que se parte para corrigir. Null se não se puderem fazer: falta o preço de mercado ou, ao vender, o que se pagou. */
function base(c: ConsultaDeCarro): EntradaSimulacao | null {
  const mediana = medianaDe(c), operacao = operacaoDe(c), preco = precoDe(c), perfil = profissional(c) ? 'lojista' as const : 'particular' as const;
  if (!mediana || (perfil === 'lojista' && operacao === 'vender' && preco === null)) return null;
  return { objetivo: 0, reparacao: c.entrada.reparacao ?? 0, iva: true, desconto: DESCONTO_PADRAO, ...c.contas, perfil, operacao, preco, mediana };
}
/** O que o ecrã mostra para corrigir. */
export function contasDe(c: ConsultaDeCarro): ContasEmUso | null {
  const b = base(c);
  return b && { objetivo: b.objetivo, objetivoEm: b.objetivoEm ?? 'euros', reparacao: b.reparacao, iva: b.iva, valor: c.valor };
}

/** As contas corrigidas, com o preço de mercado do dia da consulta e nunca com o de hoje. */
export function comCorrecao(c: ConsultaDeCarro, { objetivo, objetivoEm, reparacao, iva }: CorrecaoContas): { entrada: EntradaSimulacao; contas: ContasLojista | ContasCalculadora } | null {
  const b = base(c), novas = { objetivo, objetivoEm, reparacao, iva };
  return b && { entrada: { ...b, ...novas }, contas: { ...(c.contas ?? { operacao: b.operacao, preco: b.preco }), ...novas } };
}

/** Se todos os pontos têm valor. Um só em texto precisa de uma resposta. */
export const podeAceitar = (p: Pontos | null) => p !== null && p.carro === undefined && p.outro === undefined;
/** As contas com o que o gerente pediu. Null se não mexer nelas. */
export function contasPedidas(agora: CorrecaoContas | null, p: Pontos): CorrecaoContas | null {
  if (!agora || (!p.lucro && p.reparacao === undefined && p.iva === undefined)) return null;
  const { objetivo, objetivoEm } = p.lucro ?? agora;
  return { objetivo, objetivoEm, reparacao: p.reparacao ?? agora.reparacao, iva: p.iva ?? agora.iva };
}

/** Como o site escreve os modelos (NOMES e SIGLAS em frontend/src/lib/formatar.ts): "Série 3", "Classe A", "GLC". */
const NOMES: Record<string, string> = { serie: 'Série', gti: 'GTI', rs: 'RS', amg: 'AMG', gr: 'GR', opc: 'OPC', sd: 'SD', se: 'SE' };
const SIGLAS = /^((rs|sq)\d|(cla|cls|gl[abceks]|eq[abcesv]|[chz]r-v|cr-[xz]|c-hr|lbx|nsx|mcv|mg[abf]?|mgtf|[ehz]s|zt(-t)?|ct|gs|is|l[cs]|nx|r[cxz]|sc|ux)|(cx|mx)-?\d+|(xc|ex|ec|ev)\d+|id\.\d)$/;
const nomeDoModelo = (t: string) => t.split(' ').map(p => NOMES[p] ?? (SIGLAS.test(p) ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1))).join(' ');
export const carroDe = ({ entrada: { marca, modelo, ano } }: { entrada: Pick<ConsultaDeCarro['entrada'], 'marca' | 'modelo' | 'ano'> }) => [marca, modelo && nomeDoModelo(modelo), ano && `de ${ano}`].filter(Boolean).join(' ');
/** Onde o site abre o resultado. */
export function caminhoDe(c: ConsultaDeCarro): string {
  if (c.tipo === 'anuncio') return `/comparar?ver=anuncio&passo=resultado&consulta=${c.id}`;
  return c.tipo === 'calculadora' ? `/avancado?passo=contas&consulta=${c.id}` : `/${c.entrada.operacao}/${c.contas ? 'profissional' : 'particular'}?passo=resultado&consulta=${c.id}`;
}
