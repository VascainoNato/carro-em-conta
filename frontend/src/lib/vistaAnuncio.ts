import { formatarData, formatarEuros, nomeFonte, plural } from "@/lib/formatar";
import type { LeituraAnuncio, VistaLeitura } from "@/types/anuncioColado.types";
import type { HistoriaAnuncio } from "@/types/avaliacao.types";

/** As últimas mudanças de preço: mais do que estas não se leem. */
const MUDANCAS = 4;

/** O que vimos do anúncio: o preço, o que mudou e há quanto tempo está à venda. "Saiu do mercado" não quer dizer vendido. */
export function linhasDaHistoria(h: HistoriaAnuncio): { rotulo: string; valor: string }[] {
  const mudancas = h.precos.flatMap((p, i) => (i && p.preco !== h.precos[i - 1].preco ? [{ ...p, antes: h.precos[i - 1].preco }] : [])), diferenca = h.preco - h.precoInicial;
  return [
    { rotulo: "Preço no anúncio", valor: formatarEuros(h.preco) },
    { rotulo: "Primeiro preço que vimos", valor: `${formatarEuros(h.precoInicial)}${diferenca ? ` (${diferenca < 0 ? "baixou" : "subiu"} ${formatarEuros(Math.abs(diferenca))})` : ""}` },
    ...mudancas.slice(-MUDANCAS).map((m) => ({ rotulo: `${m.preco < m.antes ? "Baixou" : "Subiu"} a ${formatarData(m.data)}`, valor: `de ${formatarEuros(m.antes)} para ${formatarEuros(m.preco)}` })),
    h.aVenda ? { rotulo: "À venda", valor: h.dias ? `há ${h.diasMinimo ? "pelo menos " : ""}${plural(h.dias, "dia", "dias")}` : "visto hoje pela primeira vez" } : { rotulo: "Saiu do mercado", valor: `visto pela última vez a ${formatarData(h.vistoEm)}` },
  ];
}

/** O que se diz à pessoa antes de ela confirmar os dados. */
export function montarLeitura({ encontrado, site, carro, historia }: LeituraAnuncio): VistaLeitura {
  if (encontrado) return { titulo: `Encontrámos este anúncio (${historia ? nomeFonte(historia.fonte) : site})`, texto: "Confirme os dados do veículo ou corrija o que não estiver certo.", linhas: historia ? linhasDaHistoria(historia) : [] };
  return carro.modelo
    ? { titulo: "Lemos os dados do anúncio", texto: "Confirme os dados do veículo e complete o que faltar.", linhas: [] }
    : { titulo: "Não identificámos o modelo", texto: "Escolha a marca e o modelo na lista. Se não estiverem lá, não há dados para fazer a comparação.", linhas: [] };
}
