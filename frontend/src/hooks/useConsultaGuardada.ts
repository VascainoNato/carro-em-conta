"use client";

import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { ErroHttp } from "@/lib/http";
import { limitesDe } from "@/lib/intervalo";
import { guardarConsulta, obterConsulta, obterResumo } from "@/services/consulta.service";
import type { Conta } from "@/types/conta.types";
import type { Consulta, NovaConsulta, PedidoConsulta } from "@/types/consulta.types";
import { PEDIDO_CONTA } from "./useConta";
import { referenciaDe } from "./useErro";

/** O princípio de tudo o que são listas e contagens de consultas. Com a conta na chave, quem entra a seguir no mesmo navegador nunca vê o histórico de quem saiu. */
export const chaveConsultas = (contaId?: string) => ["consultas", contaId];
export const COMUM_CONSULTAS = { retry: false, staleTime: 60_000, meta: { discreto: true } };
export const pedidoResumo = (contaId?: string) => ({
  ...COMUM_CONSULTAS, queryKey: [...chaveConsultas(contaId), "resumo"], queryFn: ({ signal }: { signal: AbortSignal }) => obterResumo({}, signal), enabled: contaId !== undefined,
});

/** Depois de cancelar ou reativar: tudo o que depende de a consulta estar ativa. */
export function acertarConsultas(cliente: QueryClient, contaId?: string) {
  for (const queryKey of [chaveConsultas(contaId), ["consulta", contaId], ["numero", contaId], ["acessos", contaId], ["links", contaId], ["loja", contaId]]) void cliente.invalidateQueries({ queryKey });
}

/** Porque não abre a consulta que o endereço pede. */
export interface Recusa { motivo: "sem-sessao" | "sem-acesso" | "cancelada" | /** De outra pessoa: só ela a pode reativar. */ "indisponivel" | "avaria"; id: string; referencia: string | null; repetir: () => void }
const motivoDe = (e: Error): Recusa["motivo"] => (!(e instanceof ErroHttp) ? "avaria" : e.codigo === "CONSULTA_CANCELADA" ? "cancelada" : e.codigo === "CONSULTA_INDISPONIVEL" ? "indisponivel" : e.codigo === "SEM_SESSAO" ? "sem-sessao" : ["NAO_ENCONTRADO", "PEDIDO_INVALIDO"].includes(e.codigo) ? "sem-acesso" : "avaria");
/** Na calculadora, o mesmo carro é a mesma consulta, com o mesmo número. */
function mesmoCarro(a: PedidoConsulta | null, b: PedidoConsulta) {
  const ver = (p: PedidoConsulta | null) => (p?.tipo === "calculadora" ? JSON.stringify([p.entrada.marca, p.entrada.modelo, p.entrada.ano, p.entrada.km, p.entrada.combustivel, p.entrada.caixa, limitesDe(p.entrada)]) : null);
  return ver(a) !== null && ver(a) === ver(b);
}

type Aberta<T extends Consulta["tipo"]> = Extract<Consulta, { tipo: T }>;

interface Abertura<T extends Consulta["tipo"]> { /** Já há o que é preciso para preencher o formulário. */ pronto: boolean; /** Corre uma vez por consulta: troca o que estava no ecrã e pede o resultado. */ abrir: (c: Aberta<T>) => void }

/** Para quem tem sessão, guarda a consulta e abre a que o endereço pede. */
export function useConsultaGuardada<T extends Consulta["tipo"]>(tipo: T, { pronto, abrir }: Abertura<T>) {
  const cliente = useQueryClient();
  const id = useSearchParams().get("consulta");
  const { data: conta, isPending: semConta } = useQuery({ ...PEDIDO_CONTA, enabled: false });
  // Pode ser da própria pessoa, de um colega (partilhada no chat ou, para o lojista, vista na lista da loja) ou estar cancelada. Só a API sabe se esta pessoa a pode abrir, e pergunta-se sempre: o acesso pode ter sido retirado.
  const { data, error: recusada, isPending: aPerguntar, refetch } = useQuery({ queryKey: ["consulta", conta?.id, id], queryFn: ({ signal }) => obterConsulta(id!, signal), enabled: id !== null && !!conta, retry: false, meta: { discreto: true } });
  // Uma falha de rede não fecha a consulta que já está no ecrã; perder o acesso, sim.
  const caiu = recusada && (!data || motivoDe(recusada) !== "avaria") ? recusada : null, encontrada = caiu ? undefined : data?.consulta, escolhida = encontrada?.tipo === tipo ? (encontrada as Aberta<T>) : undefined;

  /** A que se acabou de guardar neste ecrã. */
  const [feita, setFeita] = useState<string | null>(null), [numero, setNumero] = useState<string | null>(null), [falhou, setFalhou] = useState<string | null>(null), pedida = useRef<PedidoConsulta | null>(null);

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

  const motivo = id === null || semConta || encontrada ? null : conta === null ? "sem-sessao" as const : caiu ? motivoDe(caiu) : null;
  return {
    /** Null se abriu, se ainda se está a ver ou se o endereço não pede nenhuma. */
    recusa: motivo && id ? { motivo, id, referencia: referenciaDe(recusada), repetir: () => { void refetch(); } } satisfies Recusa : null,
    /** O número da que está no ecrã. */
    numero: escolhida?.numero ?? numero,
    escolhida,
    /** Uma consulta que responde a um cliente tem de ficar guardada: se não ficou, diz-se. */ falhou,
    /** A consulta do resultado que está no ecrã: a que se abriu ou a que se acabou de fazer. A de um colega não conta: só o dono a partilha. */
    atual: escolhida ? (data?.propria ? escolhida.id : null) : feita,
    /** Ainda não se sabe se a consulta do endereço existe. */
    aProcurar: id !== null && (semConta || (!!conta && (aPerguntar || (escolhida !== undefined && !pronto)))),
    /** Se falhar, o resultado que a pessoa pediu não é afetado. */
    guardar: (pedido: NovaConsulta) => {
      const atual = cliente.getQueryData<Conta | null>(PEDIDO_CONTA.queryKey);
      if (!atual) return;
      if (!mesmoCarro(pedida.current, pedido)) setNumero(null);
      pedida.current = pedido; setFeita(null); setFalhou(null);
      guardarConsulta(pedido).then(
        (nova) => {
          void cliente.invalidateQueries({ queryKey: chaveConsultas(atual.id) });
          if (pedido.solicitacao) void cliente.invalidateQueries({ queryKey: ["pedidos", atual.id] });
          // Uma resposta atrasada não troca a consulta que já está no ecrã.
          if (pedida.current === pedido) { setFeita(nova.id); setNumero(nova.numero); }
        },
        (e: Error) => { if (pedido.solicitacao && pedida.current === pedido) setFalhou(e.message); },
      );
    },
  };
}
