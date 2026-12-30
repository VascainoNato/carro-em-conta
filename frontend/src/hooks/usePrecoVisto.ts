"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { montarPrecos } from "@/lib/preco";
import { experimentarPreco } from "@/services/processo.service";
import type { CorrecaoContas, Preco } from "@/types/processo.types";
import { useAtraso } from "./useAtraso";
import { chaveProcessos } from "./useColunas";
import { useConta } from "./useConta";

/** O lucro, a diferença para o mercado e a resposta de um preço, sem gravar nada. As contas são da API. Null enquanto não houver preço. */
export function usePrecoVisto(id: string | null, versao: number | undefined, preco: Preco | null, contas: CorrecaoContas | null = null, /** O preço para o cliente, que pode ser do outro lado das contas. */ proposta = false) {
  const pedido = useAtraso(preco ? JSON.stringify({ preco, contas, proposta }) : null), contaId = useConta().conta?.id;
  const { data } = useQuery({
    queryKey: [...chaveProcessos(contaId), "preco", id, versao, pedido], queryFn: ({ signal }) => experimentarPreco(id!, JSON.parse(pedido!), signal),
    enabled: id !== null && pedido !== null, placeholderData: keepPreviousData, retry: false, meta: { discreto: true },
  });
  return preco && pedido && data ? montarPrecos(data) : null;
}
