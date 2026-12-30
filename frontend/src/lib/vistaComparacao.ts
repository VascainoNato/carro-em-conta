import { montarBarras } from "@/lib/escalas";
import { detalheFiltro, formatarEuros, nomeModelo, plural } from "@/lib/formatar";
import { anosLargos, temIntervalo } from "@/lib/intervalo";
import { textoDias, textoFaixa } from "@/lib/vistaMercado";
import { factosDaComparacao } from "@/lib/vistaRelatorio";
import type { VistaComparacao } from "@/types/ecra.types";
import type { Filtro, ModeloComparado } from "@/types/mercado.types";

const ANOS = 8;
export const idModelo = (f: Filtro) => [f.marca, f.modelo, f.ano, f.combustivel, f.anoMin, f.anoMax, f.km, f.kmMin, f.kmMax].join("|");

/** O índice do valor mais baixo. Sem dois valores, ou com um empate, ninguém ganha. */
function maisBaixo(valores: (number | null)[]): number {
  const conhecidos = valores.filter((v) => v !== null), minimo = Math.min(...conhecidos);
  return conhecidos.length < 2 || conhecidos.filter((v) => v === minimo).length > 1 ? -1 : valores.indexOf(minimo);
}

/** Os anos a mostrar são os mesmos em todos os gráficos: os mais próximos dos anos escolhidos ou, sem eles, os mais recentes. */
function anosComuns(modelos: ModeloComparado[]): number[] {
  const todos = [...new Set(modelos.flatMap((m) => m.porAno.map((a) => a.ano)))].sort((a, b) => b - a);
  const escolhidos = modelos.flatMap(({ filtro: f }) => (f.ano ? [[f.ano, f.ano]] : temIntervalo(f.anoMin, f.anoMax) ? [[f.anoMin ?? -Infinity, f.anoMax ?? Infinity]] : []));
  // Dentro de um intervalo, todos os anos estão à mesma distância: ficam os mais recentes.
  const longe = (ano: number) => Math.min(...escolhidos.map(([de, ate]) => Math.max(0, de - ano, ano - ate)));
  return (escolhidos.length ? [...todos].sort((a, b) => longe(a) - longe(b) || b - a) : todos).slice(0, ANOS).sort((a, b) => b - a);
}

/** Dois filtros do mesmo modelo distinguem-se pelo ano, pelos km ou pelo combustível. */
export function nomesUnicos(modelos: ModeloComparado[]): string[] {
  const nomes = modelos.map((m) => nomeModelo(m.filtro));
  return modelos.map((m, i) => (nomes.filter((x) => x === nomes[i]).length > 1 ? `${nomes[i]} (${detalheFiltro(m.filtro)})` : nomes[i]));
}

export function montarComparacao(modelos: ModeloComparado[]): VistaComparacao {
  const nomes = modelos.map((m) => nomeModelo(m.filtro)), unicos = nomesUnicos(modelos), nomeUnico = (m: ModeloComparado) => unicos[modelos.indexOf(m)];
  const precos = modelos.map((m) => m.resumo.mediana);
  const barato = maisBaixo(precos), rapido = maisBaixo(modelos.map((m) => m.resumo.diasAteSair)), menosPerde = maisBaixo(modelos.map((m) => (m.diferencaPorAno !== null && m.diferencaPorAno > 0 ? m.diferencaPorAno : null)));
  // Do mais barato para o mais caro, como no semáforo. Com preços iguais nas pontas, ninguém ganha nem perde.
  const caro = maisBaixo(precos.map((p) => (p === null ? null : -p)));
  const lugarDe = (i: number): VistaComparacao["colunas"][number]["lugar"] => (precos[i] === null || barato < 0 || caro < 0 ? null
    : i === barato ? { tom: "bom", mensagem: "Mais barato" } : i === caro ? { tom: "mau", mensagem: "Mais caro" } : { tom: "atencao", mensagem: "Preço intermédio" });
  const linha = (rotulo: string, valor: (m: ModeloComparado) => string | null, ganha = -1, selo = "") =>
    ({ rotulo, valores: modelos.map((m, i) => ({ texto: valor(m), ...(i === ganha && { selo }) })) });
  const linhas = [
    linha("Metade dos veículos custa entre", (m) => (m.resumo.de !== null ? textoFaixa(m.resumo) : null)),
    linha("Diferença de preço entre um ano e o anterior", (m) => (m.diferencaPorAno !== null ? formatarEuros(m.diferencaPorAno) : null), menosPerde, "A mais pequena"),
    linha("Tempo até sair do mercado", (m) => (m.resumo.diasAteSair !== null ? textoDias(m.resumo) : null), rapido, "O mais rápido"),
    linha("Anúncios que baixaram de preço", (m) => (m.perfil !== undefined && m.resumo.percentagemBaixaram !== null ? `${m.resumo.percentagemBaixaram}%` : null)),
  ];
  const anos = anosComuns(modelos);
  // Mesma escala em todos os gráficos, para os comprimentos se poderem comparar.
  const maximo = Math.max(0, ...modelos.flatMap((m) => m.porAno.filter((a) => anos.includes(a.ano)).map((a) => a.mediana)));
  const semAno = modelos.filter(({ filtro: f }) => !f.ano && !temIntervalo(f.anoMin, f.anoMax)).length;
  return {
    frase: barato < 0 ? null : `O ${nomeUnico(modelos[barato])} é o mais barato: ${modelos.flatMap((m, i) => (i === barato || m.resumo.mediana === null ? [] : `menos ${formatarEuros(m.resumo.mediana - precos[barato]!)} do que o ${nomeUnico(m)}`)).join(" e ")}.`,
    colunas: modelos.map((m, i) => ({
      id: idModelo(m.filtro), nome: nomes[i], detalhe: detalheFiltro(m.filtro),
      preco: m.resumo.mediana !== null ? formatarEuros(m.resumo.mediana) : "Sem veículos à venda", anuncios: plural(m.resumo.anuncios, "veículo à venda", "veículos à venda"), lugar: lugarDe(i),
      selos: [...(i === barato && caro < 0 ? ["Mais barato"] : []), ...(i === rapido ? ["Sai mais depressa"] : [])],
    })),
    // Uma linha sem valores em nenhum modelo não compara nada.
    factos: factosDaComparacao(modelos, unicos),
    // As consultas antigas têm "0%" de descidas, de quando só havia dois dias de recolha.
    linhas: linhas.filter((l) => l.valores.some((v) => v.texto !== null)).map((l) => ({ ...l, valores: l.valores.map((v) => ({ ...v, texto: v.texto ?? "Sem dados" })) })),
    graficos: maximo === 0 ? [] : modelos.map((m, i) => ({
      id: idModelo(m.filtro), titulo: nomeUnico(modelos[i]),
      barras: montarBarras(anos.map((ano) => {
        const p = m.porAno.find((a) => a.ano === ano);
        return { id: String(ano), rotulo: String(ano), valor: p?.mediana ?? 0, detalhe: plural(p?.anuncios ?? 0, "anúncio", "anúncios") };
      }), m.filtro.ano ? String(m.filtro.ano) : undefined, maximo).map((b, j) => (m.porAno.some((a) => a.ano === anos[j]) ? b : { ...b, valor: "Sem veículos" })),
    })),
    avisos: [
      ...modelos.flatMap((m) => { const anos = anosLargos(m.filtro); return anos ? [`${nomeModelo(m.filtro)}: pesquisou veículos ${anos}. Com um intervalo tão largo, os preços podem apresentar discrepâncias. Para um valor mais exato, escolha menos anos.`] : []; }),
      ...(modelos.some((m) => m.filtro.modelo === null) ? ["Em “todos os modelos”, o preço junta modelos diferentes da marca. Escolha um modelo para ter um valor mais exato."] : []),
      ...(semAno > 0 && semAno < modelos.length ? ["Só alguns modelos têm o ano escolhido. Para uma comparação mais justa, use o mesmo ano em todos."] : []),
      ...modelos.filter((m) => m.meta.qualidade === "poucos-dados").map((m) => `Há poucos ${nomeUnico(m)} à venda. Use este preço com cautela.`),
    ],
  };
}
