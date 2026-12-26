"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { guardarConsulta, obterConsulta, obterConsultas } from "@/services/consulta.service";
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
  const propria = id ? data?.find((c) => c.id === id) : undefined;
  // Pode ser de um colega: partilhada no chat ou, para o lojista, vista na lista da loja. Só a API sabe se esta pessoa a pode abrir.
  const { data: deOutro, isPending: semResposta } = useQuery({ queryKey: ["consulta", conta?.id, id], queryFn: ({ signal }) => obterConsulta(id!, signal), enabled: id !== null && !!conta?.loja && data !== undefined && !propria, retry: false, staleTime: Infinity, meta: { discreto: true } });
  const aPerguntar = !!conta?.loja && data !== undefined && !propria && semResposta;
  const encontrada = propria ?? deOutro, escolhida = encontrada?.tipo === tipo ? (encontrada as Aberta<T>) : undefined;

  /** A que se acabou de guardar neste ecrã. */
  const [feita, setFeita] = useState<string | null>(null), pedida = useRef<PedidoConsulta | null>(null);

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
    /** A consulta do resultado que está no ecrã: a que se abriu ou a que se acabou de fazer. A de um colega não conta: só o dono a partilha. */
    atual: escolhida ? propria?.id ?? null : feita,
    /** Ainda não se sabe se a consulta do endereço existe. */
    aProcurar: id !== null && (semConta || (!!conta && (semLista || aPerguntar || (escolhida !== undefined && !pronto)))),
    /** Se falhar, o resultado que a pessoa pediu não é afetado. */
    guardar: (pedido: PedidoConsulta) => {
      const atual = cliente.getQueryData<Conta | null>(PEDIDO_CONTA.queryKey);
      if (!atual) return;
      const queryKey = chaveConsultas(atual.id);
      pedida.current = pedido; setFeita(null);
      guardarConsulta(pedido).then(
        (nova) => {
          cliente.setQueryData<Consulta[]>(queryKey, (antes) => antes && [nova, ...antes.filter((c) => c.id !== nova.id)]);
          // Uma resposta atrasada não troca a consulta que já está no ecrã.
          if (pedida.current === pedido) setFeita(nova.id);
        },
        () => {},
      );
    },
  };
}
