"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { verConvite } from "@/services/loja.service";
import { guardarTokenConvite, useTokenConvite } from "@/stores/acesso.store";
import { useConta } from "./useConta";

/** Lê o link do convite. O token vem depois do "#", que nunca chega ao servidor, e sai logo do endereço para não ficar no histórico. */
export function useConvite() {
  const { conta, aCarregar } = useConta();
  const token = useTokenConvite();
  const [lido, setLido] = useState(false);
  useEffect(() => {
    const ler = () => {
      const novo = window.location.hash.slice(1);
      if (novo) { guardarTokenConvite(novo); window.history.replaceState(null, "", window.location.pathname); }
      setLido(true);
    };
    ler();
    window.addEventListener("hashchange", ler);
    return () => window.removeEventListener("hashchange", ler);
  }, []);
  const { data, error, isPending } = useQuery({ queryKey: ["convite", token], queryFn: ({ signal }) => verConvite(token!, signal), enabled: token !== null && !conta && !aCarregar, retry: false, staleTime: Infinity, meta: { discreto: true } });
  return {
    conta, convite: data && token ? { ...data, token } : null,
    aCarregar: !lido || aCarregar || (token !== null && !conta && isPending),
    erro: error?.message ?? (token === null ? "O link não está completo. Abra-o outra vez a partir do email." : null),
  };
}
