"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { erroDoFicheiro, filtrosParado, montarAberta, montarEnvio, montarResumoGaragem, montarViatura } from "@/lib/vistaGaragem";
import { pode } from "@/lib/permissoes";
import { enviarStock, guardarConsulta, obterEnvios, mudarTendencia, obterGaragem, obterViatura, tirarViatura } from "@/services/garagem.service";
import { abrirJanelaGaragem, avisarGaragem, filtrarGaragem, reporGaragem, useGaragemStore } from "@/stores/garagem.store";
import type { Conta } from "@/types/conta.types";
import type { OrdemGaragem } from "@/types/garagem.types";
import type { Opcao } from "@/types/ecra.types";
import { useConta } from "./useConta";
import { usePaginacao, useRecuarPagina } from "./usePaginacao";

export const GARAGEM = "/painel/garagem";
const chaveGaragem = (conta: string | undefined) => ["garagem", conta];
export const chaveViatura = (conta: string | undefined, id: string | null) => [...chaveGaragem(conta), "carro", id];
export const acertarGaragem = (cliente: QueryClient, conta: string | undefined) => cliente.invalidateQueries({ queryKey: chaveGaragem(conta) });
/** A da loja é de todos, mas só muda quem gere o stock. */
const podeMudar = (c: Conta | null) => pode(c, "garagem:usar") && (!c!.loja || pode(c, "stock:gerir"));

const ORDENS: Opcao<OrdemGaragem>[] = [{ valor: "recentes", rotulo: "Mais recentes" }, { valor: "parados", rotulo: "Há mais tempo no stand" }, { valor: "valor", rotulo: "Preço de mercado" }];

export function useGaragem() {
  const { conta } = useConta(), { dias, ordem, aviso } = useGaragemStore(), daLoja = !!conta?.loja;
  const { pagina, porPagina, mudarPagina, mudarPorPagina } = usePaginacao("garagem", `${dias}-${ordem}`), pedido = { dias, ordem, pagina, porPagina };
  const { data, error, refetch, isPlaceholderData } = useQuery({ queryKey: [...chaveGaragem(conta?.id), "lista", pedido], queryFn: ({ signal }) => obterGaragem(pedido, signal), placeholderData: keepPreviousData, retry: false, staleTime: 30_000, enabled: !!conta, meta: { discreto: true } });
  useRecuarPagina(pagina, data?.paginas, mudarPagina);
  // Ao sair, a garagem volta ao princípio: um aviso ou uma janela antiga não podem reaparecer.
  useEffect(() => reporGaragem, []);
  const carros = useMemo(() => (data?.itens ?? []).map(montarViatura), [data]);
  return {
    daLoja, podeMudar: podeMudar(conta), carros, vazia: data?.resumo.total === 0, resumo: data ? montarResumoGaragem(data.resumo) : [], aviso,
    filtros: data ? filtrosParado(data.resumo) : [], dias, ordem, ordens: ORDENS.filter((o) => daLoja || o.valor !== "parados"), filtrar: filtrarGaragem,
    aCarregar: !data && !error, aMudar: isPlaceholderData, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    paginacao: { pagina, porPagina, mudarPagina, mudarPorPagina, paginas: data?.paginas ?? 1, total: data?.total ?? 0 },
  };
}

/** O carro aberto fica no endereço: os emails e os avisos abrem-no assim, e o botão de voltar do browser fecha-o. */
export const abrirCarro = (id: string) => window.history.pushState(null, "", `${GARAGEM}?carro=${id}`);
export const fecharCarro = () => window.history.replaceState(null, "", GARAGEM);
export function useDadosViatura(id: string | null) {
  const { conta } = useConta();
  return useQuery({ queryKey: chaveViatura(conta?.id, id), queryFn: ({ signal }) => obterViatura(id!, signal), enabled: !!conta && id !== null, retry: false, staleTime: 30_000, meta: { discreto: true } });
}
export function useViaturaAberta() {
  const id = useSearchParams().get("carro"), { conta } = useConta(), { data, error, refetch } = useDadosViatura(id);
  const passar = (tipo: "carro" | "tirar" | "lembretes") => { fecharCarro(); abrirJanelaGaragem({ tipo, id: id! }); };
  return {
    id, aberta: id !== null, carro: useMemo(() => data && montarAberta(data), [data]), consulta: data?.consulta ?? null, podeMudar: podeMudar(conta), daLoja: !!conta?.loja,
    erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); }, fechar: fecharCarro, alterar: () => passar("carro"), tirar: () => passar("tirar"), lembrar: () => passar("lembretes"),
  };
}
/** Liga e desliga o aviso de subidas e descidas. Muda logo no ecrã, e volta atrás se falhar. */
export function useTendencia(id: string | null) {
  const cliente = useQueryClient(), { conta } = useConta(), chave = chaveViatura(conta?.id, id), { data } = useDadosViatura(id);
  const { mutate, isPending, error, variables } = useMutation({ mutationFn: mudarTendencia, meta: { discreto: true }, onSuccess: (v) => cliente.setQueryData(chave, v) });
  return { ligada: isPending ? variables.ligada : !!data?.tendencia, erro: error?.message ?? null, mudar: (ligada: boolean) => { if (id && !isPending) mutate({ id, ligada }); } };
}
export function useTirarViatura() {
  const cliente = useQueryClient(), { conta } = useConta(), janela = useGaragemStore((s) => s.janela), id = janela?.tipo === "tirar" ? janela.id : null, { data } = useDadosViatura(id);
  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: tirarViatura, meta: { discreto: true },
    onSuccess: (_r, antigo) => { abrirJanelaGaragem(null); avisarGaragem("Veículo removido da garagem."); cliente.removeQueries({ queryKey: chaveViatura(conta?.id, antigo) }); void acertarGaragem(cliente, conta?.id); },
  });
  return { aberta: id !== null, carro: data ? montarViatura(data).titulo : "", aTirar: isPending, erro: error?.message ?? null, tirar: () => { if (id && !isPending) mutate(id); }, fechar: () => { reset(); abrirJanelaGaragem(null); } };
}

/** Guardar o carro de um resultado. Só com um modelo e um ano certos: sem eles não se sabe que carro é. */
export function useGuardarNaGaragem(consulta: string | null, carro: { modelo: string | null; ano: number | null } | null) {
  const cliente = useQueryClient(), { conta } = useConta();
  const { mutate, data, isPending, error } = useMutation({ mutationFn: guardarConsulta, meta: { discreto: true }, onSuccess: () => { void acertarGaragem(cliente, conta?.id); } });
  if (!consulta || !carro?.modelo || !carro.ano || !podeMudar(conta)) return null;
  return { daLoja: !!conta?.loja, aGuardar: isPending, erro: error?.message ?? null, href: data ? `${GARAGEM}?carro=${data.id}` : null, guardar: () => { if (!isPending) mutate(consulta); } };
}

export function useStock() {
  const cliente = useQueryClient(), { conta } = useConta(), aberta = useGaragemStore((s) => s.janela?.tipo === "stock"), chave = [...chaveGaragem(conta?.id), "stock"];
  const { data, dataUpdatedAt, error } = useQuery({ queryKey: chave, queryFn: ({ signal }) => obterEnvios(signal), enabled: aberta && pode(conta, "stock:gerir"), retry: false, meta: { discreto: true } });
  const envio = useMutation({
    mutationFn: async (f: File) => { const erro = erroDoFicheiro(f); if (erro) throw new Error(erro); return enviarStock(f); },
    meta: { discreto: true }, onSuccess: (lista) => cliente.setQueryData(chave, lista),
  });
  return {
    aberta, envios: (data ?? []).map((e) => montarEnvio(e, new Date(dataUpdatedAt))), aEnviar: envio.isPending, enviado: envio.data?.[0]?.nome ?? null,
    erro: envio.error?.message ?? (error ? "Não foi possível ver os ficheiros enviados." : null), enviar: (f: File) => { if (!envio.isPending) envio.mutate(f); }, fechar: () => { envio.reset(); abrirJanelaGaragem(null); },
  };
}
