"use client";

import { useQuery } from "@tanstack/react-query";
import { pode } from "@/lib/permissoes";
import { obterEquipa } from "@/services/loja.service";
import { useConta } from "./useConta";

/** Os nomes da equipa, para escolher de quem se veem os dados. Vazio para quem não a gere. */
export function usePessoas() {
  const { conta } = useConta();
  const { data } = useQuery({ queryKey: ["loja", conta?.id, "equipa"], queryFn: ({ signal }) => obterEquipa(signal), enabled: pode(conta, "colaboradores:gerir"), retry: false, meta: { discreto: true } });
  return (data?.colaboradores ?? []).map(({ id, nome }) => ({ id, nome }));
}
