"use client";

import { keepPreviousData, useQueries } from "@tanstack/react-query";
import { useEffect } from "react";
import { pode } from "@/lib/permissoes";
import { COLUNA_DA_ACAO, montarCartao, VAZIAS } from "@/lib/processos";
import { obterColuna } from "@/services/processo.service";
import { abrirJanelaProcesso, arrastar, filtrarQuadro, reporQuadro, useQuadroStore, verColuna, verMais } from "@/stores/quadro.store";
import type { Acao, AcaoVista } from "@/types/processo.types";
import { chaveProcessos, useColunas } from "./useColunas";
import { useConta } from "./useConta";
import { montarConsulta } from "./useConsultas";
import { useAgir } from "./useProcesso";

const POR_COLUNA = 20, MAXIMO = 200;

/** O quadro da loja: uma lista por coluna, cada uma com o seu "Ver mais". As colunas são as que o lojista escolheu. */
export function useQuadro() {
  const { conta } = useConta(), decide = pode(conta, "processos:decidir"), { pessoa, dias, quantos, coluna, aArrastar, aviso } = useQuadroStore(), { pedir, aEnviar, mensagem } = useAgir(), { quadro, colunas: daLoja, erro: semColunas, repetir } = useColunas();
  useEffect(() => reporQuadro, []);
  const pedidos = useQueries({ queries: daLoja.map(({ id }) => {
    const p = { coluna: id, pessoa, dias: Number(dias), quantos: quantos[id] ?? POR_COLUNA };
    return { queryKey: [...chaveProcessos(conta?.id), "coluna", p], queryFn: ({ signal }: { signal: AbortSignal }) => obterColuna(p, signal), enabled: pode(conta, "processos:usar"), placeholderData: keepPreviousData, retry: false, staleTime: 15_000, refetchOnWindowFocus: true, meta: { discreto: true } };
  }) });
  /** As ações que levam o cartão que se arrasta para esta coluna. */
  const para = (id: string): Acao[] => (!aArrastar ? [] : aArrastar.destinos.includes(id) ? ["mover"] : aArrastar.acoes.filter((a) => a !== "mover" && COLUNA_DA_ACAO[a] === id));
  const colunas = daLoja.map((c, i) => {
    const { data, dataUpdatedAt, error, refetch, isPlaceholderData } = pedidos[i], agora = new Date(dataUpdatedAt), itens = data?.itens ?? [], total = data?.total ?? 0;
    const possiveis = para(c.id);
    return {
      id: c.id, nome: c.nome, vazia: c.origem ? VAZIAS[c.origem] : "Nenhuma consulta nesta coluna.", total, aCarregar: !data && !error, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); }, aMudar: isPlaceholderData,
      cartoes: itens.map((x) => ({
        ...montarCartao(x, montarConsulta(x.consulta, agora), agora, daLoja),
        agir: (a: AcaoVista) => (a.acao === "mover" ? pedir(x.consulta.id, x.processo.versao, [a.acao], a.coluna) : abrirJanelaProcesso({ id: x.consulta.id, acoes: [a.acao] })), pegar: () => arrastar({ id: x.consulta.id, versao: x.processo.versao, acoes: x.processo.acoes, destinos: x.processo.destinos }),
      })),
      /** Null quando não se está a arrastar nada. */ aceita: aArrastar && !itens.some((x) => x.consulta.id === aArrastar.id) ? possiveis.length > 0 : null,
      largar: () => { if (aArrastar && possiveis.length) pedir(aArrastar.id, aArrastar.versao, possiveis, c.id); arrastar(null); },
      mais: total > itens.length && itens.length < MAXIMO ? () => verMais(c.id, Math.min(MAXIMO, itens.length + POR_COLUNA)) : null,
    };
  });
  return {
    colunas, /** A que se via pode ter sido eliminada entretanto. */ aVer: daLoja.some((c) => c.id === coluna) ? coluna : "consultas", verColuna, largarFora: () => arrastar(null), decide, edita: pode(conta, "quadro:editar"),
    pessoa, dias, filtrar: filtrarQuadro, aviso, erro: mensagem, ocupado: aEnviar, aCarregar: !quadro && !semColunas, semColunas, repetir,
  };
}
