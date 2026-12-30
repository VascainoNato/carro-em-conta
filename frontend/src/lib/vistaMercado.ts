import { posicao } from "@/lib/escalas";
import { formatarEuros, formatarNumero, plural } from "@/lib/formatar";
import type { VistaGrafico } from "@/types/ecra.types";
import type { FaixaPreco, PontoAno, PontoKm, Resumo } from "@/types/mercado.types";

export const A_RECOLHER = "A recolher dados";
export const anuncios = (n: number) => plural(n, "anúncio", "anúncios");

export const textoFaixa = (r: Resumo) => (r.de !== null && r.ate !== null ? `${formatarEuros(r.de)} a ${formatarEuros(r.ate)}` : "Sem dados");
export const textoDias = (r: Resumo) => (r.diasAteSair !== null ? plural(r.diasAteSair, "dia", "dias") : A_RECOLHER);

/** Quantos carros há em cada faixa de preço, com a faixa do valor indicado em destaque. */
export function montarFaixas(faixas: FaixaPreco[], destaque: { nome: string; valor: number } | null): VistaGrafico | null {
  if (!faixas.length) return null;
  const maximo = Math.max(...faixas.map((f) => f.quantos));
  const barras = faixas.map((f) => ({
    id: String(f.de), rotulo: f.ate === null ? `${formatarNumero(f.de)} € ou mais` : `${formatarNumero(f.de)} a ${formatarEuros(f.ate)}`,
    valor: plural(f.quantos, "veículo", "veículos"), detalhe: plural(f.quantos, "veículo", "veículos"), largura: posicao(f.quantos, 0, maximo),
    destaque: destaque !== null && destaque.valor >= f.de && (f.ate === null || destaque.valor < f.ate),
  }));
  const legenda = destaque && barras.some((b) => b.destaque) ? `Em destaque, onde fica ${destaque.nome}: ${formatarEuros(destaque.valor)}.` : "Cada barra mostra quantos veículos estão à venda nesse preço.";
  return { titulo: "Quantos veículos há em cada preço", legenda, barras };
}

export const pontosAno = (l: PontoAno[]) => l.map((p) => ({ id: String(p.ano), rotulo: String(p.ano), valor: p.mediana, detalhe: anuncios(p.anuncios) }));
export const pontosKm = (l: PontoKm[]) => l.map((p) => ({
  id: String(p.de), valor: p.mediana, detalhe: anuncios(p.anuncios),
  rotulo: p.ate ? `${formatarNumero(p.de / 1000)} a ${formatarNumero(p.ate / 1000)} mil km` : `Mais de ${formatarNumero(p.de / 1000)} mil km`,
}));

/** Só aceita ligações http, para um endereço estranho no banco nunca virar código. */
export const ligacaoSegura = (url: string) => (/^https?:\/\//.test(url) ? url : null);
