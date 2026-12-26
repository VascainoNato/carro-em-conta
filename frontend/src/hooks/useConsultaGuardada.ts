"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { guardarConsulta, obterConsultas } from "@/services/consulta.service";
import type { Conta } from "@/types/conta.types";
import type { Consulta, PedidoConsulta } from "@/types/consulta.types";
import { PEDIDO_CONTA } from "./useConta";

/** Com a conta na chave, quem entra a seguir no mesmo navegador nunca vê o histórico de quem saiu. */
export const chaveConsultas = (contaId?: string) => ["consultas", contaId];
export const pedidoConsultas = (contaId?: string) => ({
  queryKey: chaveConsultas(contaId), queryFn: ({ signal }: { signal: AbortSignal }) => obterConsultas(signal), enabled: contaId !== undefined, retry: false, staleTime: 60_000, meta: { discreto: true },
});

type Aberta<T extends Consulta["tipo"]> = Extract<Consulta, { tipo: T }>;

interface Abertura<T extends Consulta["tipo"]> { /** Já há o que é preciso para preencher o formulário. */ pronto: boolean; /** Corre uma vez por consulta: troca o que estava no ecrã e pede o resultado. */ abrir: (c: Aberta<T>) => void }

/** Para quem tem sessão, guarda a consulta e abre a que o endereço pede. */
export function useConsultaGuardada<T extends Consulta["tipo"]>(tipo: T, { pronto, abrir }: Abertura<T>) {
  const cliente = useQueryClient();
  const id = useSearchParams().get("consulta");
  const { data: conta, isPending: semConta } = useQuery({ ...PEDIDO_CONTA, enabled: false });
  const { data, isPending: semLista } = useQuery({ ...pedidoConsultas(conta?.id), enabled: id !== null && !!conta });
  const escolhida = id ? data?.find((c): c is Aberta<T> => c.id === id && c.tipo === tipo) : undefined;

  // Escolher outra consulta na pesquisa do cabeçalho, já neste ecrã, troca o que cá estava.
  const aberta = useRef<string | null>(null), idEscolhida = pronto ? escolhida?.id ?? null : null;
  const aoAbrir = useEffectEvent(() => { if (escolhida) abrir(escolhida); });
  useLayoutEffect(() => {
    if (idEscolhida === aberta.current) return;
    // Sem consulta no endereço, esquece a anterior: se se voltar atrás no browser, abre outra vez.
    aberta.current = idEscolhida;
    if (idEscolhida) aoAbrir();
  }, [idEscolhida]);
  // O Next guarda o estado das páginas de onde se sai: ao voltar, a mesma consulta abre-se de novo.
  useEffect(() => () => { aberta.current = null; }, []);

  return {
    escolhida,
    /** Ainda não se sabe se a consulta do endereço existe. */
    aProcurar: id !== null && (semConta || (!!conta && (semLista || (escolhida !== undefined && !pronto)))),
    /** Se falhar, o resultado que a pessoa pediu não é afetado. */
    guardar: (pedido: PedidoConsulta) => {
      const atual = cliente.getQueryData<Conta | null>(PEDIDO_CONTA.queryKey);
      if (!atual) return;
      const queryKey = chaveConsultas(atual.id);
      guardarConsulta(pedido).then(
        (nova) => cliente.setQueryData<Consulta[]>(queryKey, (antes) => antes && [nova, ...antes.filter((c) => c.id !== nova.id)]),
        () => {},
      );
    },
  };
}
