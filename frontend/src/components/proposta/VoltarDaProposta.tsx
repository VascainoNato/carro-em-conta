"use client";

import { VoltarNaCena } from "@/components/base/PlacaDirecao";
import { useConta } from "@/hooks/useConta";
import { pode } from "@/lib/permissoes";

/** Volta à página de onde a pessoa veio. Quem chegou por um link vai para os pedidos, para o painel ou, sem sessão, para o início. */
export function VoltarDaProposta() {
  const { conta } = useConta();
  return <VoltarNaCena href={!conta ? "/" : pode(conta, "solicitacoes:fazer") ? "/painel/consultas?aba=pedidos" : "/painel"} />;
}
