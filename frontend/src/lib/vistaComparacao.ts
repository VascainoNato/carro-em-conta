import { montarBarras } from "@/lib/escalas";
import { detalheFiltro, formatarEuros, nomeModelo, plural } from "@/lib/formatar";
import { textoDias, textoFaixa } from "@/lib/vistaMercado";
import type { VistaComparacao } from "@/types/ecra.types";
import type { Filtro, ModeloComparado } from "@/types/mercado.types";

const ANOS = 8;
export const idModelo = (f: Filtro) => [f.marca, f.modelo, f.ano, f.combustivel].join("|");

/** O índice do valor mais baixo. Sem dois valores, ou com um empate, ninguém ganha. */
function maisBaixo(valores: (number | null)[]): number {
  const conhecidos = valores.filter((v) => v !== null), minimo = Math.min(...conhecidos);
  return conhecidos.length < 2 || conhecidos.filter((v) => v === minimo).length > 1 ? -1 : valores.indexOf(minimo);
}

/** Os anos a mostrar são os mesmos em todos os gráficos: os mais próximos dos anos escolhidos ou, sem eles, os mais recentes. */
function anosComuns(modelos: ModeloComparado[]): number[] {
  const todos = [...new Set(modelos.flatMap((m) => m.porAno.map((a) => a.ano)))].sort((a, b) => b - a);
  const escolhidos = modelos.flatMap((m) => m.filtro.ano ?? []);
  const longe = (ano: number) => Math.min(...escolhidos.map((e) => Math.abs(e - ano)));
  return (escolhidos.length ? [...todos].sort((a, b) => longe(a) - longe(b) || b - a) : todos).slice(0, ANOS).sort((a, b) => b - a);
}

export function montarComparacao(modelos: ModeloComparado[]): VistaComparacao {
  const nomes = modelos.map((m) => nomeModelo(m.filtro)), repetido = (n: string) => nomes.filter((x) => x === n).length > 1;
  const nomeUnico = (m: ModeloComparado) => (repetido(nomeModelo(m.filtro)) ? `${nomeModelo(m.filtro)} (${detalheFiltro(m.filtro)})` : nomeModelo(m.filtro));
  const precos = modelos.map((m) => m.resumo.mediana);
  const barato = maisBaixo(precos), rapido = maisBaixo(modelos.map((m) => m.resumo.diasAteSair)), menosPerde = maisBaixo(modelos.map((m) => (m.diferencaPorAno !== null && m.diferencaPorAno > 0 ? m.diferencaPorAno : null)));
  const linha = (rotulo: string, valor: (m: ModeloComparado) => string | null, ganha = -1, selo = "") =>
    ({ rotulo, valores: modelos.map((m, i) => ({ texto: valor(m), ...(i === ganha && { selo }) })) });
  const linhas = [
    linha("Metade dos carros custa entre", (m) => (m.resumo.de !== null ? textoFaixa(m.resumo) : null)),
    linha("Diferença de preço entre um ano e o anterior", (m) => (m.diferencaPorAno !== null ? formatarEuros(m.diferencaPorAno) : null), menosPerde, "A mais pequena"),
    linha("Tempo até sair do mercado", (m) => (m.resumo.diasAteSair !== null ? textoDias(m.resumo) : null), rapido, "O mais rápido"),
    linha("Anúncios que baixaram de preço", (m) => (m.resumo.percentagemBaixaram !== null ? `${m.resumo.percentagemBaixaram}%` : null)),
  ];
  const anos = anosComuns(modelos);
  // Mesma escala em todos os gráficos, para os comprimentos se poderem comparar.
  const maximo = Math.max(0, ...modelos.flatMap((m) => m.porAno.filter((a) => anos.includes(a.ano)).map((a) => a.mediana)));
  const semAno = modelos.filter((m) => !m.filtro.ano).length;
  return {
    frase: barato < 0 ? null : `O ${nomeUnico(modelos[barato])} é o mais barato: ${modelos.flatMap((m, i) => (i === barato || m.resumo.mediana === null ? [] : `menos ${formatarEuros(m.resumo.mediana - precos[barato]!)} do que o ${nomeUnico(m)}`)).join(" e ")}.`,
    colunas: modelos.map((m, i) => ({
      id: idModelo(m.filtro), nome: nomes[i], detalhe: detalheFiltro(m.filtro),
      preco: m.resumo.mediana !== null ? formatarEuros(m.resumo.mediana) : "Sem carros à venda", anuncios: plural(m.resumo.anuncios, "carro à venda", "carros à venda"),
      selos: [...(i === barato ? ["Mais barato"] : []), ...(i === rapido ? ["Sai mais depressa"] : [])],
    })),
    // Uma linha sem valores em nenhum modelo não compara nada.
    linhas: linhas.filter((l) => l.valores.some((v) => v.texto !== null)).map((l) => ({ ...l, valores: l.valores.map((v) => ({ ...v, texto: v.texto ?? "Sem dados" })) })),
    graficos: maximo === 0 ? [] : modelos.map((m, i) => ({
      id: idModelo(m.filtro), titulo: nomeUnico(modelos[i]),
      barras: montarBarras(anos.map((ano) => {
        const p = m.porAno.find((a) => a.ano === ano);
        return { id: String(ano), rotulo: String(ano), valor: p?.mediana ?? 0, detalhe: plural(p?.anuncios ?? 0, "anúncio", "anúncios") };
      }), m.filtro.ano ? String(m.filtro.ano) : undefined, maximo).map((b, j) => (m.porAno.some((a) => a.ano === anos[j]) ? b : { ...b, valor: "Sem carros" })),
    })),
    avisos: [
      ...(semAno > 0 && semAno < modelos.length ? ["Só alguns modelos têm o ano escolhido. Para uma comparação mais justa, use o mesmo ano em todos."] : []),
      ...modelos.filter((m) => m.meta.qualidade === "poucos-dados").map((m) => `Há poucos ${nomeUnico(m)} à venda. Use este preço com cautela.`),
    ],
  };
}
