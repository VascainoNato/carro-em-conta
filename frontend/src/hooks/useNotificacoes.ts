"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { montarAviso } from "@/lib/notificacoes";
import { eliminarNotificacao, limparNotificacoes, marcarLidas, obterNotificacoes } from "@/services/notificacao.service";
import type { Notificacao, Sino } from "@/types/notificacao.types";
import { useConta } from "./useConta";

export const chaveSino = (conta: string | undefined) => ["notificacoes", conta];

/** Os avisos da conta. Quem está numa loja sabe logo, pela ligação do chat; os outros, ao abrir ou voltar à página. */
export function useNotificacoes() {
  const cliente = useQueryClient(), { conta } = useConta(), queryKey = chaveSino(conta?.id);
  const { data, dataUpdatedAt, isPending, error, refetch } = useQuery({ queryKey, queryFn: ({ signal }) => obterNotificacoes(signal), enabled: !!conta, retry: false, staleTime: 30_000, refetchOnWindowFocus: true, meta: { discreto: true } });
  /** Muda quando chega um aviso com a página aberta: é o que faz o sinal abanar. */
  const [visto, setVisto] = useState({ maior: null as number | null, chegou: 0 }), maior = data ? data.avisos[0]?.id ?? 0 : null;
  if (maior !== null && maior !== visto.maior) setVisto({ maior, chegou: visto.chegou + (visto.maior !== null && maior > visto.maior && data!.porLer > 0 ? 1 : 0) });
  const [aberto, setAberto] = useState(false);
  /** As que estavam por ler ao abrir: continuam assinaladas enquanto se leem. */
  const [novas, setNovas] = useState<number[]>([]);
  const leitura = useMutation({
    mutationFn: marcarLidas, meta: { discreto: true },
    onSuccess: (_r, ate) => cliente.setQueryData<Sino>(queryKey, (s) => s && { avisos: s.avisos.map((a) => (a.id <= ate ? { ...a, lida: true } : a)), porLer: s.avisos.filter((a) => a.id > ate && !a.lida).length }),
    onError: () => cliente.invalidateQueries({ queryKey }),
  });
  /** Saem logo da lista. Se falhar, a lista do servidor volta e diz-se porquê. */
  const mutationKey = ["eliminar-aviso", conta?.id], tirar = async (sai: (a: Notificacao) => boolean) => {
    await cliente.cancelQueries({ queryKey });
    cliente.setQueryData<Sino>(queryKey, (s) => s && { avisos: s.avisos.filter((a) => !sai(a)), porLer: Math.max(0, s.porLer - s.avisos.filter((a) => sai(a) && !a.lida).length) });
  };
  // Com várias a sair ao mesmo tempo, só a última pede a lista: antes disso, ainda trazia as outras.
  const acertar = () => { if (cliente.isMutating({ mutationKey }) === 1) void cliente.invalidateQueries({ queryKey }); };
  const eliminacao = useMutation({ mutationKey, mutationFn: eliminarNotificacao, meta: { discreto: true }, onMutate: (id) => tirar((a) => a.id === id), onSettled: acertar });
  const limpeza = useMutation({ mutationKey, mutationFn: limparNotificacoes, meta: { discreto: true }, onMutate: (ate) => tirar((a) => a.id <= ate), onSettled: acertar });
  const mudar = (abrir: boolean) => {
    setAberto(abrir);
    eliminacao.reset(); limpeza.reset();
    if (!abrir || !data) return;
    setNovas(data.avisos.filter((a) => !a.lida).map((a) => a.id));
    if (data.porLer && data.avisos[0]) leitura.mutate(data.avisos[0].id);
  };
  const agora = new Date(dataUpdatedAt);
  return {
    comConta: !!conta, chegou: visto.chegou, aberto, mudar, porLer: data?.porLer ?? 0,
    avisos: (data?.avisos ?? []).map((a) => montarAviso(a, agora)).map((v) => ({ ...v, porLer: v.porLer || (aberto && novas.includes(v.id)) })),
    aCarregar: isPending, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    falhou: eliminacao.isError || limpeza.isError, eliminar: (id: number) => { limpeza.reset(); eliminacao.mutate(id); }, limpar: () => { eliminacao.reset(); if (data?.avisos[0]) limpeza.mutate(data.avisos[0].id); },
  };
}
