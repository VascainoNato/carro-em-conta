"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { montarLinha } from "@/lib/escalas";
import { capitalizar, formatarData, formatarDiaMes, formatarEuros, formatarKm, nomeFonte, plural } from "@/lib/formatar";
import { A_RECOLHER, anuncios, ligacaoSegura, textoDias } from "@/lib/vistaMercado";
import { obterEvolucao, obterMercado, obterVeiculos } from "@/services/mercado.service";
import type { Vistos } from "@/types/consulta.types";
import type { Indicador, LinhaVeiculo, VistaTabela } from "@/types/ecra.types";
import type { Evolucao, Filtro, Mercado, Pagina, Veiculo } from "@/types/mercado.types";


export function montarIndicadores({ resumo: r, meta }: Mercado): Indicador[] {
  return [
    { id: "dias", rotulo: "Tempo até sair do mercado", valor: textoDias(r), detalhe: r.diasAteSair !== null ? `Com base em ${plural(r.saidasDoMercado, "saída", "saídas")}` : "Ainda há poucas saídas registadas" },
    { id: "descidas", rotulo: "Baixaram de preço", valor: r.percentagemBaixaram !== null ? `${r.percentagemBaixaram}%` : "Sem dados", detalhe: `${r.baixaram} de ${anuncios(r.anuncios)}` },
    { id: "recolha", rotulo: "Última recolha", valor: meta.ultimaRecolha ? formatarData(meta.ultimaRecolha) : A_RECOLHER },
  ];
}

export const montarEvolucao = (e: Evolucao) => e.porDia && montarLinha(e.porDia.map((p) => ({ id: p.data, rotulo: formatarDiaMes(p.data), valor: p.mediana, detalhe: anuncios(p.anuncios) })));

export const montarVeiculo = (v: Veiculo): LinhaVeiculo => ({
  id: v.id, versao: v.versao ?? "—", ano: v.ano ? String(v.ano) : "—", km: v.km !== null ? formatarKm(v.km) : "—",
  combustivel: v.combustivel ? capitalizar(v.combustivel) : "—", caixa: v.caixa ? capitalizar(v.caixa) : "—",
  preco: formatarEuros(v.preco), baixou: v.baixou ? `Baixou ${formatarEuros(v.baixou)}` : null,
  dias: v.diasMinimo && v.diasAnunciado === 0 ? "—" : `${v.diasMinimo ? "Mais de " : ""}${v.diasAnunciado}`, fonte: nomeFonte(v.fonte), url: ligacaoSegura(v.url),
});
export const montarTabela = (p: Pagina<Veiculo>): VistaTabela => ({
  linhas: p.itens.map(montarVeiculo), pagina: p.pagina, paginas: p.paginas, resumo: plural(p.total, "carro à venda", "carros à venda"),
});

/** O mercado como se viu no dia de uma consulta. Só se guardou a primeira página de carros. */
export const montarVisto = (m: Vistos["calculadora"]["mercado"]) => ({ indicadores: montarIndicadores(m), evolucao: montarEvolucao(m.evolucao), tabela: { ...montarTabela(m.veiculos), paginas: 1 } });

/** Os carros à venda, uma página de cada vez. */
export function useVeiculos(filtro: Filtro | null, opcoes: { retry?: boolean; meta?: { discreto: boolean } } = {}) {
  const chave = JSON.stringify(filtro);
  const [paginacao, setPaginacao] = useState({ chave, pagina: 1 });
  // Um filtro novo volta à primeira página.
  const pagina = paginacao.chave === chave ? paginacao.pagina : 1;
  const { data, error } = useQuery({ ...opcoes, enabled: filtro !== null, placeholderData: keepPreviousData, queryKey: ["veiculos", filtro, pagina], queryFn: ({ signal }) => obterVeiculos(filtro!, pagina, signal) });
  return { tabela: data ? montarTabela(data) : null, erro: error, mudarPagina: (p: number) => setPaginacao({ chave, pagina: p }) };
}

export function useMercado(filtro: Filtro | null) {
  const comum = { enabled: filtro !== null, placeholderData: keepPreviousData };
  const mercado = useQuery({ ...comum, queryKey: ["mercado", filtro], queryFn: ({ signal }) => obterMercado(filtro!, signal) });
  const evolucao = useQuery({ ...comum, queryKey: ["evolucao", filtro], queryFn: ({ signal }) => obterEvolucao(filtro!, signal) });
  const { tabela, erro: erroVeiculos, mudarPagina } = useVeiculos(filtro);

  return {
    indicadores: mercado.data ? montarIndicadores(mercado.data) : [],
    evolucao: evolucao.data ? montarEvolucao(evolucao.data) : null,
    tabela, mudarPagina,
    erro: (mercado.error ?? evolucao.error ?? erroVeiculos)?.message ?? null,
    aCarregar: mercado.isLoading,
    aAtualizar: mercado.isPlaceholderData,
  };
}
