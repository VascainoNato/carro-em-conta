"use client";

import { isCancelledError, MutationCache, QueryCache, QueryClient, useQueryClient } from "@tanstack/react-query";
import { ErroHttp } from "@/lib/http";
import { fecharErro, mostrarErro, useErroStore } from "@/stores/erro.store";

const AVARIAS = ["ERRO_INTERNO", "BANCO_INDISPONIVEL", "API_INDISPONIVEL"];
/** Uma avaria do nosso lado. Os outros erros da API são previstos e aparecem junto do campo. */
export const eInesperado = (e: unknown) => !(e instanceof ErroHttp) || AVARIAS.includes(e.codigo);
/** O número que aparece no registo do servidor, para se encontrar o erro. */
export const referenciaDe = (e: unknown) => (e instanceof ErroHttp && e.pedidoId) || null;

const avisar = (e: unknown) => { if (!isCancelledError(e) && eInesperado(e)) mostrarErro(referenciaDe(e)); };

/** Todos os pedidos passam por aqui. Com "meta: { discreto: true }", a falha não tapa o ecrã. */
export const criarCliente = () => new QueryClient({
  // Se já há dados no ecrã, uma atualização falhada não os esconde.
  queryCache: new QueryCache({ onError: (e, q) => { if (!q.meta?.discreto && q.state.data === undefined) avisar(e); } }),
  mutationCache: new MutationCache({ onError: (e, _v, _r, m) => { if (!m.meta?.discreto) avisar(e); } }),
});

export function useErro() {
  const cliente = useQueryClient();
  return {
    erro: useErroStore((s) => s.erro),
    /** Fecha o ecrã e repete o que falhou a carregar. Um formulário fica como estava, pronto a enviar outra vez. */
    tentar: () => { fecharErro(); void cliente.refetchQueries({ type: "active", predicate: (q) => q.state.status === "error" }); },
  };
}
