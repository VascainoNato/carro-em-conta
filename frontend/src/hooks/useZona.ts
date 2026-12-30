"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useMemo } from "react";
import { formatarData } from "@/lib/formatar";
import { pode } from "@/lib/permissoes";
import { GRAFICOS, JANELAS, montarAvisoMercado, montarCartao, montarEvolucao, montarLista, montarZonas, OPCOES_LISTA } from "@/lib/vistaZona";
import { abrirAviso, eliminarAviso, obterAvisos, obterZona } from "@/services/zona.service";
import { abrirJanelaZona, avisarZona, reporZona, useZonaStore, verZona } from "@/stores/zona.store";
import type { FiltroZona, GraficoAviso, Janela, Zona, VistaAvisoMercado } from "@/types/zona.types";
import { useConta } from "./useConta";
import { montarVeiculo } from "./useMercado";
import { usePaginaLocal } from "./usePaginacao";

export const MERCADO = "/painel/mercado";
export const chaveAvisos = (conta: string | undefined) => ["zona", conta, "avisos"];

const SEM_FILTROS: FiltroZona = {};
function useDadosZona(zona: Zona, dias: Janela, filtros = SEM_FILTROS, soLoja = false) {
  const { conta } = useConta();
  return useQuery({ queryKey: ["zona", conta?.id, "mercado", zona, dias, filtros], queryFn: ({ signal }) => obterZona({ zona, dias, ...filtros }, signal), enabled: pode(conta, "mercado:ver") && (!soLoja || !!conta?.loja), placeholderData: keepPreviousData, retry: false, staleTime: 5 * 60_000, meta: { discreto: true } });
}
export function useZona() {
  const { conta } = useConta(), { zona, dias, lista, filtros, aviso } = useZonaStore(), { data, error, refetch, isPlaceholderData } = useDadosZona(zona, dias, filtros);
  // Ao sair, volta ao princípio: uma janela ou um aviso antigo não podem reaparecer.
  useEffect(() => reporZona, []);
  return {
    aviso, zona, dias, lista, listas: OPCOES_LISTA, janelas: JANELAS, zonas: data ? montarZonas(data.zonas, !!conta?.loja) : null, ver: verZona,
    vista: useMemo(() => data && { ...montarLista(data, lista, Object.keys(filtros).length > 0), zona: data.zona }, [data, lista, filtros]), atualizado: data?.atualizado ? `Dados de ${formatarData(data.atualizado)}` : null,
    aMudar: isPlaceholderData, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
  };
}
/** O cartão do painel de quem gere uma loja. Se falhar, o painel fica sem ele. */
export function useCartaoZona() {
  const { data } = useDadosZona("distrito", "30", SEM_FILTROS, true);
  return useMemo(() => (data ? montarCartao(data) : null), [data]);
}

/** O aviso aberto fica no endereço, para as notificações o abrirem. */
export const verAviso = (id: string) => window.history.pushState(null, "", `${MERCADO}?aviso=${id}`);
const fechar = () => window.history.replaceState(null, "", MERCADO);
function useDadosAvisos() {
  const { conta } = useConta();
  return useQuery({ queryKey: chaveAvisos(conta?.id), queryFn: ({ signal }) => obterAvisos(signal), enabled: !!conta, retry: false, staleTime: 60_000, meta: { discreto: true } });
}
/** Se esta pessoa já tem um aviso para o carro, em qualquer zona. Ligar abre a janela para o criar; desligar pede confirmação. */
export function useAvisoDoCarro(carro: { marca: string; modelo: string }) {
  const { data } = useDadosAvisos(), aviso = data?.find((a) => a.marca === carro.marca && a.modelo === carro.modelo);
  return { ligado: data ? !!aviso : null, mudar: () => { if (aviso) pedirEliminar(montarAvisoMercado(aviso)); else abrirJanelaZona({ tipo: "novo", carro }); } };
}
const pedirEliminar = (a: VistaAvisoMercado) => abrirJanelaZona({ tipo: "eliminar", id: a.id, nome: `${a.nome} (${a.zona})` });
/** Os avisos desta pessoa e o que está aberto, que pode ter vindo de uma notificação. */
export function useAvisosMercado() {
  const { data, error, refetch } = useDadosAvisos(), id = useSearchParams().get("aviso"), avisos = useMemo(() => data?.map(montarAvisoMercado) ?? null, [data]);
  const { linhas, paginacao } = usePaginaLocal("avisos", avisos ?? []), { porPagina, mudarPagina } = paginacao, lugar = avisos?.findIndex((a) => a.id === id) ?? -1;
  // Um aviso aberto a partir de uma notificação pode estar noutra página.
  const mostrar = useEffectEvent(() => mudarPagina(Math.floor(lugar / porPagina) + 1)), encontrado = lugar >= 0 ? id : null;
  useEffect(() => { if (encontrado) mostrar(); }, [encontrado]);
  return {
    paginacao, avisos: avisos && linhas.map((a) => ({ ...a, aberto: a.id === id, abrir: () => verAviso(a.id), eliminar: () => { if (a.id === id) fechar(); pedirEliminar(a); } })),
    /** O aviso do endereço já foi eliminado. */ perdido: !!avisos && id !== null && lugar < 0,
    erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); }, fechar,
  };
}
/** A evolução de um aviso e os anúncios que apareceram nos últimos dias. */
export function useAnunciosDoAviso(id: string) {
  const { conta } = useConta(), grafico = useZonaStore((s) => s.grafico);
  const { data, error, refetch } = useQuery({ queryKey: [...chaveAvisos(conta?.id), id], queryFn: ({ signal }) => abrirAviso(id, signal), enabled: !!conta, retry: false, meta: { discreto: true } });
  return { grafico, graficos: GRAFICOS, verGrafico: (g: GraficoAviso) => verZona({ grafico: g }), evolucao: useMemo(() => data && montarEvolucao(data, grafico), [data, grafico]), carros: data?.anuncios.map((v) => montarVeiculo(v, data.modelo === null)) ?? null, restantes: data ? data.novos - data.anuncios.length : 0, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); }, fechar };
}
export function useEliminarAviso() {
  const cliente = useQueryClient(), { conta } = useConta(), janela = useZonaStore((s) => s.janela), alvo = janela?.tipo === "eliminar" ? janela : null;
  const { mutate, isPending, error, reset } = useMutation({ mutationFn: eliminarAviso, meta: { discreto: true }, onSuccess: (lista, id) => { cliente.setQueryData(chaveAvisos(conta?.id), lista); cliente.removeQueries({ queryKey: [...chaveAvisos(conta?.id), id] }); abrirJanelaZona(null); avisarZona("Aviso eliminado."); } });
  return { aberta: !!alvo, nome: alvo?.nome ?? "", aEliminar: isPending, erro: error?.message ?? null, eliminar: () => { if (alvo && !isPending) mutate(alvo.id); }, fechar: () => { reset(); abrirJanelaZona(null); } };
}
