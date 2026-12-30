import { ANO_MINIMO, ANOS_INTERVALO_LARGO, MINIMO_POR_BARRA, MODELOS_NA_LISTA } from '../config/regras.ts';
import type { AnaliseIntervalo, EntradaAvaliacao, PontoModelo, Precos } from '../types/avaliacao.types.ts';
import { calcularPrecos, dentroDe } from './avaliacao.hook.ts';
import { avaliarVenda } from './venda.hook.ts';

type Limite = number | null | undefined;
export const temIntervalo = (min: Limite, max: Limite) => typeof min === 'number' || typeof max === 'number';

/** Quantos anos tem o intervalo. Sem o fim conta-se até este ano, e sem o princípio desde o ano mais antigo que se aceita. */
export const larguraAnos = (min: Limite, max: Limite, esteAno: number) => (max ?? Math.max(esteAno, min ?? 0)) - (min ?? ANO_MINIMO) + 1;

/** Null se o intervalo não for largo demais, ou se não houver intervalo. */
export function avisoLargo(min: Limite, max: Limite, esteAno: number): string | null {
  const largura = larguraAnos(min, max, esteAno);
  if (!temIntervalo(min, max) || largura < ANOS_INTERVALO_LARGO) return null;
  const quais = typeof min !== 'number' ? `até ${max}` : typeof max !== 'number' ? `desde ${min}` : `de ${min} a ${max} (${largura} anos)`;
  return `Pesquisou veículos ${quais}. Com um intervalo tão largo, os preços podem apresentar discrepâncias. Para um valor mais exato, escolha menos anos.`;
}

/** Os códigos são os mesmos das outras respostas, para as listas e as contagens as juntarem. */
function responder(vender: boolean, p: Precos, min: Limite, max: Limite): Pick<AnaliseIntervalo, 'codigo' | 'mensagem'> {
  const abaixo = p.mercado < (min ?? 0), acima = p.mercado > (max ?? Infinity);
  if (vender) {
    const { codigo } = avaliarVenda(abaixo ? min! : p.mercado, p.mercado);
    if (codigo !== 'cabe-no-mercado') return { codigo: codigo as AnaliseIntervalo['codigo'], mensagem: 'O seu intervalo está acima do mercado' };
    return { codigo, mensagem: acima ? 'Pode pedir mais' : 'Dentro do intervalo que pretende' };
  }
  if (abaixo) return { codigo: 'bom-preco', mensagem: 'Abaixo do seu orçamento' };
  if (!acima) return { codigo: 'cabe-no-mercado', mensagem: 'Dentro do seu orçamento' };
  return p.baixo <= max! ? { codigo: 'apertado', mensagem: 'Só os mais baratos cabem no orçamento' } : { codigo: 'caro', mensagem: 'Acima do seu orçamento' };
}

export function avaliarIntervalo({ operacao, precoMin: min, precoMax: max }: Pick<EntradaAvaliacao, 'operacao' | 'precoMin' | 'precoMax'>, p: Precos, valores: number[]): AnaliseIntervalo | null {
  if (!temIntervalo(min, max)) return null;
  const diferenca = p.mercado < (min ?? 0) ? p.mercado - min! : p.mercado > (max ?? Infinity) ? p.mercado - max! : 0;
  return { ...responder(operacao === 'vender', p, min, max), diferenca: Math.round(diferenca * 100) / 100, dentro: valores.filter(v => dentroDe(v, min, max)).length };
}

/** O preço do meio de cada modelo: os que têm mais carros, do mais barato para o mais caro. */
export function precosPorModelo(carros: { modelo: string; preco: number }[]): PontoModelo[] {
  const modelos = new Map<string, number[]>();
  for (const c of carros) modelos.set(c.modelo, [...(modelos.get(c.modelo) ?? []), c.preco]);
  return [...modelos].filter(([, l]) => l.length >= MINIMO_POR_BARRA)
    .map(([modelo, l]) => ({ modelo, mediana: calcularPrecos(l.sort((a, b) => a - b)).mercado, anuncios: l.length }))
    .sort((a, b) => b.anuncios - a.anuncios).slice(0, MODELOS_NA_LISTA).sort((a, b) => a.mediana - b.mediana);
}
