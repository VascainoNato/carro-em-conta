import { FOLGA_VENDA_APERTADA, FOLGA_VENDA_NORMAL } from '../config/regras.ts';
import type { Veredicto } from '../types/simulacao.types.ts';

/** Arredonda ao cêntimo: 10000 x 1,005 dá 10049,999... e excluiria o próprio limite. */
export const comFolga = (base: number, folga: number) => Math.round(base * (1 + folga) * 100) / 100;

export function avaliarVenda(anunciar: number, mediana: number): Veredicto {
  if (anunciar <= comFolga(mediana, FOLGA_VENDA_NORMAL)) return { codigo: 'cabe-no-mercado', mensagem: 'Adequado ao mercado' };
  if (anunciar <= comFolga(mediana, FOLGA_VENDA_APERTADA)) return { codigo: 'apertado', mensagem: 'Possível, mas apertado' };
  return { codigo: 'dificil', mensagem: 'Difícil' };
}
