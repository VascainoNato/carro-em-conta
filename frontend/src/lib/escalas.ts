import { formatarEuros } from "./formatar";
import type { Barra, VistaLinha } from "@/types/ecra.types";

/** Posição de um valor entre min e max, de 0 a 100. */
export const posicao = (v: number, min: number, max: number) =>
  max === min ? 50 : Math.min(100, Math.max(0, (100 * (v - min)) / (max - min)));

/** Marcas redondas (1, 2 ou 5 x 10^n) que cobrem os valores. */
export function marcasEixo(min: number, max: number, quantas = 4, passoMinimo = 0): number[] {
  const bruto = Math.max(max - min, max * 0.02, 1) / (quantas - 1);
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 5, 10].map((m) => m * potencia).find((p) => p >= bruto && p >= passoMinimo) ?? passoMinimo;
  const inicio = Math.floor(min / passo) * passo;
  const marcas = [inicio];
  while (marcas.at(-1)! < max) marcas.push(marcas.at(-1)! + passo);
  return marcas;
}

export interface PontoBruto { id: string; rotulo: string; valor: number; detalhe: string; tom?: Barra["tom"] }

/** "inteiros" é para contagens: o eixo começa no zero e não tem meias unidades. */
export function montarLinha(pontos: PontoBruto[], { formatar = formatarEuros, inteiros = false }: { formatar?: (n: number) => string; inteiros?: boolean } = {}): VistaLinha | null {
  if (pontos.length < 2) return null;
  const valores = pontos.map((p) => p.valor);
  const marcas = inteiros ? marcasEixo(0, Math.max(1, ...valores), 4, 1) : marcasEixo(Math.min(...valores), Math.max(...valores));
  const min = marcas[0], max = marcas.at(-1)!;
  const y = (v: number) => 100 - posicao(v, min, max);
  const vistos = pontos.map((p, i) => ({ ...p, valor: formatar(p.valor), x: (100 * i) / (pontos.length - 1), y: y(p.valor) }));
  return {
    pontos: vistos,
    caminho: vistos.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" "),
    eixo: marcas.map((m) => ({ rotulo: formatar(m), y: y(m) })),
    inicio: vistos[0].rotulo, fim: vistos.at(-1)!.rotulo, ultimo: vistos.at(-1)!,
  };
}

/** Barras a partir do zero. O máximo pode vir de fora, para vários gráficos usarem a mesma escala. */
export function montarBarras(pontos: PontoBruto[], destaque?: string, maximo = Math.max(...pontos.map((p) => p.valor)), formatar = formatarEuros): Barra[] {
  return pontos.map((p) => ({
    id: p.id, rotulo: p.rotulo, valor: formatar(p.valor), detalhe: p.detalhe,
    largura: posicao(p.valor, 0, maximo), destaque: !destaque || destaque === p.id, ...(p.tom && { tom: p.tom }),
  }));
}
