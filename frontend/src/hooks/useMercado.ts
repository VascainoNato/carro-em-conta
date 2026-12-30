"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { montarLinha } from "@/lib/escalas";
import { capitalizar, formatarData, formatarDiaMes, formatarEuros, formatarKm, nomeFonte, plural } from "@/lib/formatar";
import type { VistaPaginas } from "@/lib/paginas";
import { A_RECOLHER, anuncios, ligacaoSegura, textoDias } from "@/lib/vistaMercado";
import { obterEvolucao, obterMercado, obterVeiculos } from "@/services/mercado.service";
import type { Vistos } from "@/types/consulta.types";
import type { Indicador, LinhaVeiculo, VistaTabela } from "@/types/ecra.types";
import type { Evolucao, Filtro, Mercado, Pagina, Veiculo } from "@/types/mercado.types";
import { usePaginacao, useRecuarPagina } from "./usePaginacao";

export function montarIndicadores({ resumo: r, meta }: Mercado): Indicador[] {
  return [
    { id: "dias", rotulo: "Tempo até sair do mercado", valor: textoDias(r), detalhe: r.diasAteSair !== null ? `Com base em ${plural(r.saidasDoMercado, "saída", "saídas")}` : "Ainda há poucas saídas registadas" },
    { id: "descidas", rotulo: "Baixaram de preço", valor: r.percentagemBaixaram !== null ? `${r.percentagemBaixaram}%` : "Sem dados", detalhe: `${r.baixaram} de ${anuncios(r.anuncios)}` },
    { id: "recolha", rotulo: "Última recolha", valor: meta.ultimaRecolha ? formatarData(meta.ultimaRecolha) : A_RECOLHER },
  ];
}

export const montarEvolucao = (e: Evolucao) => e.porDia && montarLinha(e.porDia.map((p) => ({ id: p.data, rotulo: formatarDiaMes(p.data), valor: p.mediana, detalhe: anuncios(p.anuncios) })));

/** Com todos os modelos na mesma tabela, a versão diz também o modelo. */
export const montarVeiculo = (v: Veiculo, comModelo = false): LinhaVeiculo => ({
  id: v.id, versao: [comModelo && v.modelo && capitalizar(v.modelo), v.versao].filter(Boolean).join(" ") || "—", ano: v.ano ? String(v.ano) : "—", km: v.km !== null ? formatarKm(v.km) : "—",
  combustivel: v.combustivel ? capitalizar(v.combustivel) : "—", caixa: v.caixa ? capitalizar(v.caixa) : "—",
  preco: formatarEuros(v.preco), baixou: v.baixou ? `Baixou ${formatarEuros(v.baixou)}` : null,
  dias: v.diasMinimo && v.diasAnunciado === 0 ? "—" : `${v.diasMinimo ? "Mais de " : ""}${v.diasAnunciado}`, fonte: nomeFonte(v.fonte), url: ligacaoSegura(v.url),
});
export const montarTabela = (p: Pagina<Veiculo>, comModelo = false): VistaTabela => ({
  linhas: p.itens.map((v) => montarVeiculo(v, comModelo)), resumo: plural(p.total, "veículo à venda", "veículos à venda"),
});

/** O mercado como se viu no dia de uma consulta. Só se guardou a primeira página de carros. */
export const montarVisto = (m: Vistos["calculadora"]["mercado"], comModelo = false) => ({ indicadores: montarIndicadores(m), evolucao: montarEvolucao(m.evolucao), tabela: montarTabela(m.veiculos, comModelo), paginacao: null, aMudar: false });

/** Os carros à venda, uma página de cada vez. */
export function useVeiculos(filtro: Filtro | null, opcoes: { retry?: boolean; meta?: { discreto: boolean } } = {}) {
  // Um filtro novo volta à primeira página.
  const { pagina, porPagina, mudarPagina, mudarPorPagina } = usePaginacao("mercado", JSON.stringify(filtro));
  const { data, error, isPlaceholderData } = useQuery({ ...opcoes, enabled: filtro !== null, placeholderData: keepPreviousData, queryKey: ["veiculos", filtro, pagina, porPagina], queryFn: ({ signal }) => obterVeiculos(filtro!, { pagina, porPagina }, signal) });
  useRecuarPagina(pagina, isPlaceholderData ? undefined : data?.paginas, mudarPagina);
  const paginacao: VistaPaginas | null = data ? { pagina, paginas: data.paginas, total: data.total, porPagina, mudarPagina, mudarPorPagina } : null;
  return { tabela: data ? montarTabela(data, filtro?.modelo === null) : null, erro: error, paginacao, aMudar: isPlaceholderData };
}

export function useMercado(filtro: Filtro | null) {
  const comum = { enabled: filtro !== null, placeholderData: keepPreviousData };
  const mercado = useQuery({ ...comum, queryKey: ["mercado", filtro], queryFn: ({ signal }) => obterMercado(filtro!, signal) });
  const evolucao = useQuery({ ...comum, queryKey: ["evolucao", filtro], queryFn: ({ signal }) => obterEvolucao(filtro!, signal) });
  const { tabela, erro: erroVeiculos, paginacao, aMudar } = useVeiculos(filtro);

  return {
    indicadores: mercado.data ? montarIndicadores(mercado.data) : [],
    evolucao: evolucao.data ? montarEvolucao(evolucao.data) : null,
    tabela, paginacao, aMudar,
    erro: (mercado.error ?? evolucao.error ?? erroVeiculos)?.message ?? null,
    aCarregar: mercado.isLoading,
    aAtualizar: mercado.isPlaceholderData,
  };
}
