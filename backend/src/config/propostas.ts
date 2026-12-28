import type { EstadoNoQuadro } from '../types/processo.types.ts';

/** Dias que uma proposta pode valer. */
export const VALIDADE_MAXIMA = 90;
/** Dias, depois do fim da validade, em que o link ainda abre e o email do cliente fica guardado. */
export const PROPOSTA_DIAS = 90;
export const PROPOSTAS_POR_HORA = 30;

/** Onde uma consulta pode estar para se enviar uma proposta. As outras esperam por alguém ou já terminaram. */
const ABERTAS: EstadoNoQuadro[] = ['consulta', 'propria', 'aprovada', 'proposta'];
/** "por-aprovar": falta só a aprovação. Quem decide na loja não precisa dela, nem quem trabalha numa loja que não usa a avaliação. */
export function podePropor(p: { estado: EstadoNoQuadro; aprovada: boolean }, q: { autor: boolean; gerente: boolean }, ativas: readonly string[]): 'sim' | 'por-aprovar' | 'nao' {
  if (!q.autor || !ABERTAS.includes(p.estado)) return 'nao';
  return p.aprovada || q.gerente || !ativas.includes('avaliacao') ? 'sim' : 'por-aprovar';
}
