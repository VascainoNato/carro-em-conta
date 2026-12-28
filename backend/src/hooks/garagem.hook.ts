import type { CarroGaragem } from '../types/garagem.types.ts';
import { carroDe } from './processo.hook.ts';

/** "de 2018", "de 2018 a 2021", "desde 2018" ou "até 2021", como no site. */
export function textoAno({ ano, anoMin, anoMax }: Pick<CarroGaragem, 'ano' | 'anoMin' | 'anoMax'>): string {
  if (ano) return `de ${ano}`;
  if (anoMin && anoMax) return anoMin === anoMax ? `de ${anoMin}` : `de ${anoMin} a ${anoMax}`;
  return anoMin ? `desde ${anoMin}` : anoMax ? `até ${anoMax}` : '';
}
/** "Renault Clio de 2018 a 2021". */
export const nomeNaGaragem = (c: Pick<CarroGaragem, 'marca' | 'modelo' | 'ano' | 'anoMin' | 'anoMax'>) => [carroDe({ entrada: { marca: c.marca, modelo: c.modelo, ano: null } }), textoAno(c)].filter(Boolean).join(' ');
