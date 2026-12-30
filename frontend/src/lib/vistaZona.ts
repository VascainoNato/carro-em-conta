import type { Opcao } from "@/types/ecra.types";
import type { AvisoAberto, AvisoMercado, EtiquetaAviso, GraficoAviso, GrupoZonas, Janela, LinhaZona, ListaZona, MercadoZona, VistaAvisoMercado, VistaLinhaZona } from "@/types/zona.types";
import { montarLinha, posicao } from "./escalas";
import { comAno, formatarData, formatarDiaMes, formatarEuros, formatarKm, formatarNumero, capitalizar, nomeModelo, plural } from "./formatar";
import { anuncios } from "./vistaMercado";

const dias = (n: number) => plural(n, "dia", "dias"), mudanca = (l: LinhaZona) => (l.antes && l.mediana ? ((l.mediana - l.antes) / l.antes) * 100 : 0);
const percentagem = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n).toFixed(1).replace(".", ",")}%`;
/** O nome de cada lista, a frase que diz como se chega lá e o número que a ordena. */
const LISTAS: Record<ListaZona, { nome: string; explica: (dias: number) => string; medida: (l: LinhaZona) => number; texto: (l: LinhaZona) => string; vazia: string }> = {
  mais: { nome: "Mais anunciados", explica: () => "Os modelos com mais anúncios à venda hoje.", medida: (l) => l.anuncios, texto: (l) => anuncios(l.anuncios), vazia: "Não há modelos com três anúncios ou mais." },
  menos: { nome: "Menos anunciados", explica: () => "Os modelos com menos anúncios à venda hoje, a partir de três.", medida: (l) => l.anuncios, texto: (l) => anuncios(l.anuncios), vazia: "Não há modelos com três anúncios ou mais." },
  depressa: { nome: "Saem depressa", explica: (d) => `Os modelos que ficaram menos dias à venda, entre os que saíram do mercado nos últimos ${d} dias.`, medida: (l) => l.diasSair ?? 0, texto: (l) => dias(l.diasSair ?? 0), vazia: "Nenhum modelo teve dez saídas ou mais neste período." },
  "pouca-oferta": { nome: "Saem depressa com pouca oferta", explica: (d) => `Hoje há menos à venda do que os que saíram do mercado nos últimos ${d} dias.`, medida: (l) => l.diasSair ?? 0, texto: (l) => dias(l.diasSair ?? 0), vazia: "Nenhum modelo tem hoje menos anúncios do que saídas neste período." },
  parados: { nome: "Há mais tempo à venda", explica: () => "Metade dos anúncios de cada modelo está à venda há este tempo ou mais.", medida: (l) => l.parado ?? 0, texto: (l) => `${dias(l.parado ?? 0)} ou mais`, vazia: "Nenhum modelo tem anúncios suficientes." },
  subidas: { nome: "Subidas de preço", explica: (d) => `Os modelos cujo preço mediano mais subiu em ${d} dias.`, medida: mudanca, texto: (l) => percentagem(mudanca(l)), vazia: "Nenhum modelo com anúncios suficientes subiu neste período." },
  descidas: { nome: "Descidas de preço", explica: (d) => `Os modelos cujo preço mediano mais desceu em ${d} dias.`, medida: (l) => -mudanca(l), texto: (l) => percentagem(mudanca(l)), vazia: "Nenhum modelo com anúncios suficientes desceu neste período." },
};
const ASSUNTOS: Record<ListaZona, string> = { mais: "Anúncios", menos: "Anúncios", depressa: "Tempo à venda", "pouca-oferta": "Tempo à venda", parados: "Tempo à venda", subidas: "Preço", descidas: "Preço" };
export const OPCOES_LISTA: Opcao<ListaZona>[] = (Object.keys(LISTAS) as ListaZona[]).map((valor) => ({ valor, rotulo: LISTAS[valor].nome, grupo: ASSUNTOS[valor] }));
const GRUPOS: Record<GrupoZonas["grupo"], string> = { sua: "A sua zona", conjuntos: "Conjuntos", ilhas: "Ilhas", distritos: "Outros distritos" };
/** A lista de zonas, com a da pessoa ou a do stand em primeiro. */
export const montarZonas = (grupos: GrupoZonas[], daLoja: boolean): Opcao[] => grupos.flatMap(({ grupo, zonas }) => zonas.map((z) => ({ valor: grupo === "sua" ? "distrito" : z, rotulo: z, grupo: grupo === "sua" && daLoja ? "A zona do stand" : GRUPOS[grupo] })));
export const JANELAS: Opcao<Janela>[] = [{ valor: "30", rotulo: "30 dias" }, { valor: "90", rotulo: "90 dias" }];

/** O número em destaque não se repete ao lado. */
const JA_DITO: Partial<Record<ListaZona, string>> = { mais: "Anúncios", menos: "Anúncios", depressa: "Até sair", "pouca-oferta": "Até sair" };

export function montarLinhas(lista: ListaZona, linhas: LinhaZona[]): VistaLinhaZona[] {
  const { medida, texto } = LISTAS[lista], maximo = Math.max(...linhas.map(medida), 0);
  return linhas.map((l) => ({
    id: `${l.marca} ${l.modelo}`, nome: nomeModelo(l), carro: { marca: l.marca, modelo: l.modelo }, destaque: texto(l), largura: posicao(medida(l), 0, maximo),
    dados: [
      { rotulo: "Anúncios", valor: formatarNumero(l.anuncios) }, { rotulo: "Preço mediano", valor: l.mediana === null ? "Sem dados" : formatarEuros(l.mediana) },
      ...((lista === "subidas" || lista === "descidas") && l.antes !== null ? [{ rotulo: "Antes", valor: formatarEuros(l.antes) }] : [{ rotulo: "Até sair", valor: l.diasSair === null ? "Sem dados" : dias(l.diasSair) }]),
      { rotulo: "Saídas", valor: formatarNumero(l.saidas) },
    ].filter((d) => d.rotulo !== JA_DITO[lista]),
  }));
}
/** Com filtros, uma lista vazia pode ser só por causa deles. */
export function montarLista(m: MercadoZona, lista: ListaZona, filtrado = false) {
  const g = m.listas.find((x) => x.lista === lista), { nome, explica, vazia } = LISTAS[lista];
  return { nome, explica: explica(m.dias), linhas: montarLinhas(lista, g?.linhas ?? []), falta: g?.disponivelEm ? `Ainda não há dias de recolha suficientes para esta lista. Os primeiros dados aparecem a ${formatarData(g.disponivelEm)}.` : g?.linhas.length ? null : filtrado ? "Nenhum modelo tem anúncios suficientes com estes filtros." : vazia };
}
/** No painel: os que saem depressa ou, enquanto não se souber, os mais anunciados. */
export function montarCartao(m: MercadoZona) {
  const lista = m.listas.find((l) => l.lista === "depressa")?.linhas.length ? "depressa" : "mais", { nome, linhas } = montarLista(m, lista);
  return { zona: m.zona, nome, linhas: linhas.slice(0, 3) };
}

export const GRAFICOS: Opcao<GraficoAviso>[] = [{ valor: "preco", rotulo: "Preço" }, { valor: "anuncios", rotulo: "Anúncios" }];
/** O preço mediano ou o número de anúncios, dia a dia. O gráfico do preço salta os dias com poucos anúncios. */
export function montarEvolucao({ evolucao, precoMax }: Pick<AvisoAberto, "evolucao" | "precoMax">, qual: GraficoAviso) {
  const preco = qual === "preco";
  const pontos = evolucao.flatMap((d) => (preco && d.mediana === null ? [] : [{ id: d.dia, rotulo: formatarDiaMes(d.dia), valor: preco ? d.mediana! : d.anuncios, detalhe: preco ? anuncios(d.anuncios) : d.mediana === null ? "Sem dados" : formatarEuros(d.mediana) }]));
  return {
    titulo: preco ? "Evolução do preço mediano" : "Evolução do número de anúncios", colunas: (preco ? ["Dia", "Preço mediano", "Anúncios"] : ["Dia", "Anúncios", "Preço mediano"]) as [string, string, string],
    linha: montarLinha(pontos, preco ? {} : { formatar: formatarNumero, inteiros: true }),
    nota: pontos.length < 2 ? (preco ? "A evolução aparece quando houver dois dias com três anúncios ou mais." : "A evolução aparece a partir do segundo dia de recolha.") : precoMax === null ? null : "A evolução conta todos os preços, também os que passam o máximo do aviso.",
  };
}

const limite = (a: Pick<AvisoMercado, "anoMin" | "anoMax">) => comAno("", { ano: null, anoMin: a.anoMin, anoMax: a.anoMax });
export const montarAvisoMercado = (a: AvisoMercado): VistaAvisoMercado => ({
  id: a.id, nome: nomeModelo(a), marca: a.marca, zona: a.zona, tem: a.novos > 0, novos: a.novos ? plural(a.novos, "anúncio novo", "anúncios novos") : "Sem anúncios novos",
  etiquetas: ([
    ["zona", a.zona], ["ano", limite(a).replace(/^./, (l) => l.toUpperCase())], ["km", a.kmMax !== null && `Até ${formatarKm(a.kmMax)}`], ["preco", a.precoMax !== null && `Até ${formatarEuros(a.precoMax)}`], ["combustivel", a.combustivel && capitalizar(a.combustivel)], ["caixa", a.caixa && capitalizar(a.caixa)],
  ] as [EtiquetaAviso["tipo"], string | false | null][]).flatMap(([tipo, texto]) => (texto ? [{ tipo, texto }] : [])),
});
