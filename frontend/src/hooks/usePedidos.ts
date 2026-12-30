"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { mudarNoEndereco } from "@/lib/endereco";
import { lerFiltrosPedidos, mostraNovos, noEndereco } from "@/lib/filtrosPedidos";
import { lugarInicial, pedidosNovos } from "@/lib/mapa3d";
import { montarPedido } from "@/lib/pedidos";
import { pode } from "@/lib/permissoes";
import { MINHAS_SOLICITACOES } from "@/lib/solicitacoes";
import { escolherDistritos, listarPedidos, obterMapaPedidos } from "@/services/pedido.service";
import { alternarDistrito, anunciarNovos, aoFiltrar, avisarPedidos, editarDistritos, escolherLugar, irPara, pedirMudarDistrito, reporPedidos, usePedidosStore, verNoCartao, verVista } from "@/stores/pedidos.store";
import type { FiltroPedidos, LugarMapa, PedidoCliente } from "@/types/pedido.types";
import { abrirPedido, chavePedidos, useResponder } from "./useAtender";
import { useConta } from "./useConta";
import { usePaginacao, useRecuarPagina } from "./usePaginacao";

const PAIS: LugarMapa = { zona: null, concelho: null, perto: null };

/** O separador do Mercado fica no endereço, para as notificações o abrirem. */
export type SeparadorMercado = "zona" | "solicitacoes";
export function useSeparadorMercado() {
  const separador: SeparadorMercado = useSearchParams().get("ver") === "solicitacoes" ? "solicitacoes" : "zona";
  return { separador, separadores: [{ valor: "zona" as const, rotulo: "Mercado da zona" }, { valor: "solicitacoes" as const, rotulo: "Solicitações" }], mudar: (s: SeparadorMercado) => window.history.replaceState(null, "", s === "zona" ? "/painel/mercado" : MINHAS_SOLICITACOES) };
}

/** O mapa e os filtros. Começa junto da loja. Os filtros vão no endereço: ao voltar, está tudo como se deixou. */
export function useMapaPedidos() {
  const { conta } = useConta(), filtros = lerFiltrosPedidos(useSearchParams()), chave = JSON.stringify(filtros), vista = usePedidosStore((s) => s.vista), escolhido = usePedidosStore((s) => s.lugar), aviso = usePedidosStore((s) => s.aviso), responder = useResponder();
  const { data, error, refetch, isPlaceholderData } = useQuery({ queryKey: [...chavePedidos(conta?.id), "mapa", chave], queryFn: ({ signal }) => obterMapaPedidos(filtros, signal), enabled: pode(conta, "solicitacoes:gerir"), placeholderData: keepPreviousData, retry: false, meta: { discreto: true } });
  useEffect(() => reporPedidos, []);
  // Os pedidos chegam em direto pela ligação do painel. Com outros filtros ou outros distritos começa-se de novo: o que aparece já lá estava.
  const vistos = useRef<{ chave: string; ids: Set<string> } | null>(null), comNovos = mostraNovos(filtros);
  useEffect(() => {
    if (!data || isPlaceholderData || !comNovos) return;
    const qual = JSON.stringify([chave, data.distritos]), porAtender = data.pontos.filter((p) => p.grupo === "enviada");
    if (vistos.current?.chave !== qual) { vistos.current = { chave: qual, ids: new Set(data.pontos.map((p) => p.id)) }; return; }
    const novos = pedidosNovos(porAtender, vistos.current.ids);
    for (const p of data.pontos) vistos.current.ids.add(p.id);
    if (novos.length) anunciarNovos(novos);
  }, [data, isPlaceholderData, chave, comNovos]);
  const lugar = useMemo(() => escolhido ?? (data ? lugarInicial(data) : PAIS), [escolhido, data]);
  return {
    dados: data ?? null, lugar, /** Foi a pessoa que escolheu esta zona. */ escolheu: !!escolhido, /** A lista começa em todos os distritos que a loja atende. */ lugarDaLista: escolhido ?? PAIS, irPara, abrir: abrirPedido, verTudo: () => escolherLugar(PAIS), aMudar: isPlaceholderData, vista, verVista,
    filtros, comFiltros: Object.keys(filtros).length > 0, filtrar: (f: FiltroPedidos) => { aoFiltrar(); mudarNoEndereco(noEndereco(f)); },
    aviso: aviso && { texto: aviso.texto, desfazer: aviso.desfazer ? () => { if (!responder.isPending) responder.mutate({ id: aviso.desfazer!, estado: "enviada" }); } : null },
    erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); }, editarDistritos: () => editarDistritos(data?.distritos ?? []),
  };
}
/** Os mesmos pedidos, em lista: para quem prefere ler, e para quem não usa o mapa. */
export function useListaPedidos({ zona, concelho }: LugarMapa, filtros: FiltroPedidos) {
  const { conta } = useConta(), { pagina, porPagina, mudarPagina, mudarPorPagina } = usePaginacao("pedidos", JSON.stringify([zona, concelho, filtros]));
  const { data, error, refetch, isPlaceholderData } = useQuery({ queryKey: [...chavePedidos(conta?.id), "lista", filtros, zona, concelho, pagina, porPagina], queryFn: ({ signal }) => listarPedidos({ ...filtros, zona, concelho, pagina, porPagina }, signal), enabled: pode(conta, "solicitacoes:gerir"), placeholderData: keepPreviousData, retry: false, meta: { discreto: true } });
  useRecuarPagina(pagina, isPlaceholderData ? undefined : data?.paginas, mudarPagina);
  return {
    linhas: useMemo(() => { const agora = new Date(); return data?.itens.map((p) => montarPedido(p, agora)) ?? null; }, [data]), abrir: abrirPedido, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    paginacao: { pagina, paginas: data?.paginas ?? 1, total: data?.total ?? 0, porPagina, mudarPagina, mudarPorPagina },
  };
}

/** O que o mapa precisa além dos dados: os que chegaram agora e o cartão do pin em que se carregou. */
export function useVistaMapa(pontos: PedidoCliente[]) {
  const voo = usePedidosStore((s) => s.voo), cartao = usePedidosStore((s) => s.cartao), novos = usePedidosStore((s) => s.novos);
  const noCartao = useMemo(() => { const agora = new Date(); return cartao ? pontos.filter((p) => cartao.includes(p.id)).map((p) => montarPedido(p, agora)) : []; }, [cartao, pontos]);
  return { voo, novos, noCartao, verNoCartao, fecharCartao: () => verNoCartao(null), escolher: escolherLugar, abrirNovo: () => { abrirPedido(novos[0].id); anunciarNovos([]); }, fecharNovos: () => anunciarNovos([]) };
}
/** Atender ou deixar de atender um só distrito, a partir do mapa. Pede sempre confirmação. */
export function useMudarDistrito(distritos: string[]) {
  const cliente = useQueryClient(), { conta } = useConta(), alvo = usePedidosStore((s) => s.aMudarDistrito);
  const { mutate, isPending, error, reset } = useMutation({ mutationFn: escolherDistritos, meta: { discreto: true }, onSuccess: async () => { avisarPedidos({ texto: alvo?.atender ? `A loja passou a atender ${alvo.zona}.` : `A loja deixou de atender ${alvo?.zona}.` }); pedirMudarDistrito(null); await cliente.invalidateQueries({ queryKey: chavePedidos(conta?.id) }); } });
  return {
    alvo, aGuardar: isPending, erro: error?.message ?? null, pedir: (zona: string) => pedirMudarDistrito({ zona, atender: !distritos.includes(zona) }), fechar: () => { reset(); pedirMudarDistrito(null); },
    guardar: () => { if (alvo && !isPending) mutate(alvo.atender ? [...distritos, alvo.zona] : distritos.filter((z) => z !== alvo.zona)); },
  };
}

export function useDistritosLoja(zonas: string[]) {
  const cliente = useQueryClient(), { conta } = useConta(), escolhidos = usePedidosStore((s) => s.distritos);
  const { mutate, isPending, error, reset } = useMutation({ mutationFn: escolherDistritos, meta: { discreto: true }, onSuccess: async () => { editarDistritos(null); avisarPedidos({ texto: "Distritos guardados." }); await cliente.invalidateQueries({ queryKey: chavePedidos(conta?.id) }); } });
  return {
    aberta: escolhidos !== null, opcoes: zonas.map((z) => ({ valor: z, rotulo: z })), escolhidos: escolhidos ?? [], alternar: alternarDistrito, aGuardar: isPending, erro: error?.message ?? null, podeGuardar: !!escolhidos?.length && !isPending,
    guardar: () => { if (escolhidos?.length && !isPending) mutate(escolhidos); }, fechar: () => { reset(); editarDistritos(null); },
  };
}
