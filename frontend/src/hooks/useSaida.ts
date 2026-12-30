"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { viajar } from "@/lib/viagem";
import { fecharSessao } from "@/services/conta.service";
import { guardarEmail } from "@/stores/acesso.store";
import { limparPesquisa } from "@/stores/cabecalho.store";
import { limparChat } from "@/stores/chat.store";
import { fecharSaida, useSaidaStore } from "@/stores/saida.store";
import { PAINEL, PEDIDO_CONTA, useConta } from "./useConta";

/** O que é de quem sai e não pode ficar à vista de quem entrar a seguir. */
const DA_CONTA = ["consultas", "consulta", "links", "partilha", "loja", "chat", "notificacoes", "garagem", "solicitacoes", "preferencias", "zona"];
/** O tempo de o portão descer (ver "patio-baixo" em globals.css). */
export const FECHO = 900;
const descerPortao = () => new Promise<void>((r) => { setTimeout(r, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : FECHO); });

function useEsquecer() {
  const cliente = useQueryClient();
  return () => {
    // Um pedido antigo ainda a caminho não pode repor a conta.
    void cliente.cancelQueries({ queryKey: PEDIDO_CONTA.queryKey });
    cliente.setQueryData(PEDIDO_CONTA.queryKey, null);
    for (const chave of DA_CONTA) cliente.removeQueries({ queryKey: [chave] });
    guardarEmail(""); limparPesquisa(); limparChat();
  };
}

/** Sair pela janela de confirmação: o portão desce, a sessão termina e o carro leva a pessoa ao início. */
export function useSaida() {
  const router = useRouter(), esquecer = useEsquecer(), aberta = useSaidaStore((s) => s.aberta);
  const { mutate, isPending, isSuccess, error, reset } = useMutation({
    mutationFn: () => Promise.all([fecharSessao(), descerPortao()]), meta: { discreto: true },
    onSuccess: () => viajar("tras", "/", () => { esquecer(); fecharSaida(); router.push("/"); }),
  });
  useEffect(() => { if (aberta) reset(); }, [aberta, reset]);
  const fechada = isPending || isSuccess;
  return { aberta, fechada, terminar: () => { if (!fechada) mutate(); }, cancelar: () => { if (!fechada) fecharSaida(); }, erro: error?.message ?? null };
}

/**
 * A página inicial é só para visitantes. Abrir o site nela (escrever o endereço, um favorito, um separador novo) termina a sessão.
 * Chegar lá a partir do próprio site, ou com o "Voltar" do browser, leva ao painel: ninguém sai sem querer.
 */
export function useInicioSemSessao(caminho: string) {
  const router = useRouter(), { conta, aCarregar, erro, repetir } = useConta(), esquecer = useEsquecer();
  const abriuAqui = useRef(true), decidido = useRef(false);
  const { mutate, isPending } = useMutation({ mutationFn: fecharSessao, meta: { discreto: true }, onSuccess: esquecer, onError: () => setFalhou(true) }), [falhou, setFalhou] = useState(false);
  useEffect(() => {
    if (caminho !== "/") { abriuAqui.current = false; decidido.current = false; return; }
    if (aCarregar || erro || decidido.current) return;
    // Decide-se uma vez por visita: entrar noutro separador, mais tarde, não pode terminar essa sessão.
    decidido.current = true;
    if (!conta) return;
    const [entrada] = performance.getEntriesByType?.("navigation") as PerformanceNavigationTiming[] ?? [];
    if (abriuAqui.current && entrada?.type !== "back_forward") mutate(); else router.replace(PAINEL);
  }, [caminho, conta, aCarregar, erro, mutate, router]);
  // O browser pode repor uma página guardada tal como estava, com ou sem conta: volta-se a perguntar à API.
  useEffect(() => {
    const repor = (e: PageTransitionEvent) => { if (!e.persisted) return; abriuAqui.current = false; decidido.current = false; repetir(); };
    window.addEventListener("pageshow", repor);
    return () => window.removeEventListener("pageshow", repor);
  });
  return { falhou: caminho === "/" && conta !== null && falhou, aTentar: isPending, tentar: () => mutate() };
}
