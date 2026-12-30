import type { CarroGaragem, Mudanca } from '../types/garagem.types.ts';
import type { CarroPedido } from '../types/solicitacao.types.ts';
import { carroDe } from './processo.hook.ts';

/** "de 2018", "de 2018 a 2021", "desde 2018" ou "até 2021", como no site. */
export function textoAno({ ano, anoMin, anoMax }: Pick<CarroGaragem, 'ano' | 'anoMin' | 'anoMax'>): string {
  if (ano) return `de ${ano}`;
  if (anoMin && anoMax) return anoMin === anoMax ? `de ${anoMin}` : `de ${anoMin} a ${anoMax}`;
  return anoMin ? `desde ${anoMin}` : anoMax ? `até ${anoMax}` : '';
}
/** "Renault Clio de 2018 a 2021". */
export const nomeNaGaragem = (c: Pick<CarroGaragem, 'marca' | 'modelo' | 'ano' | 'anoMin' | 'anoMax'>) => [carroDe({ entrada: { marca: c.marca, modelo: c.modelo, ano: null } }), textoAno(c)].filter(Boolean).join(' ');
/** Null se não houver dois valores, ou se a diferença não chegar ao limite, em percentagem. */
export function mudouMuito(valores: number[], limite: number, minimo = 1): Mudanca | null {
  const antes = valores[0], agora = valores.at(-1);
  return antes === undefined || agora === undefined || antes < minimo || Math.abs(agora - antes) * 100 < limite * antes ? null : { antes, agora };
}
/** O mesmo, para o carro de uma solicitação. Sem modelo: "Mini (todos os modelos) de 2009", como no site. */
export function nomeDoPedido(c: CarroPedido): string {
  const anos = { ano: c.ano, anoMin: c.anoMin ?? undefined, anoMax: c.anoMax ?? undefined };
  return c.modelo === null ? [`${c.marca} (todos os modelos)`, textoAno(anos)].filter(Boolean).join(' ') : nomeNaGaragem({ marca: c.marca, modelo: c.modelo, ...anos });
}
