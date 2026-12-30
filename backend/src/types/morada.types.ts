import type { Concelho } from './conta.types.ts';
import type { Ponto, Porta } from './local.types.ts';

/** Como a fonte externa responde, já sem o que não interessa. */
export interface MoradaExterna { distrito: string; concelho: string; localidade: string; ruas: string[]; /** O centro do código postal. Muitos não o têm. */ centro: Ponto | null; portas: Porta[] }
export interface Moradas {
  /** null quando o código postal não existe. Lança erro se o serviço falhar. */
  procurar(codigo: string): Promise<MoradaExterna | null>;
  /** O centro dos códigos que começam por estes 4 dígitos. */
  centroDe(quatro: string): Promise<Ponto | null>;
}
export interface MoradaPostal {
  codigoPostal: string; localidade: string; concelho: Concelho;
  /** Sem número de porta. Um código postal pode ter várias ruas, ou nenhuma. */
  ruas: string[];
}
