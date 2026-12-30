"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { camposInteresse, escreverInteresse, lerInteresse, type ValoresInteresse } from "@/lib/interesse";
import { mudarInteresse, obterConsulta } from "@/services/consulta.service";
import type { Consulta, Interesse } from "@/types/consulta.types";
import { useConta } from "./useConta";

/** O que a pessoa pretende, por baixo do resultado. Grava-se mal se escolhe. Null se não se aplica. */
export function useInteresse(id: string | null) {
  const { conta } = useConta(), cliente = useQueryClient(), chave = ["consulta", conta?.id, id];
  const { data } = useQuery({ queryKey: chave, queryFn: ({ signal }) => obterConsulta(id!, signal), enabled: id !== null && conta?.tipo === "particular", retry: false, meta: { discreto: true } });
  /** Enquanto falta dizer quando. */
  const [escrito, setEscrito] = useState<ValoresInteresse | null>(null);
  const envio = useMutation({
    mutationFn: (i: Interesse) => mudarInteresse(id!, i), meta: { discreto: true },
    onSuccess: ({ interesse }) => { cliente.setQueryData(chave, (x: { consulta: Consulta; propria: boolean } | undefined) => x && { ...x, consulta: { ...x.consulta, interesse } }); setEscrito(null); void cliente.invalidateQueries({ queryKey: ["solicitacoes"] }); },
  });
  const { reset } = envio;
  useEffect(() => () => { setEscrito(null); reset(); }, [reset]);
  const c = data?.consulta;
  if (conta?.tipo !== "particular" || !data?.propria || c?.tipo !== "avaliacao") return null;
  const v = escrito ?? escreverInteresse(c.interesse);
  return {
    campos: camposInteresse(v, c.entrada.operacao), guardado: envio.isSuccess && !escrito, erro: envio.error?.message ?? null,
    mudar: (campo: string, valor: string) => {
      const novo = { ...v, [campo]: valor }, { interesse } = lerInteresse(novo);
      reset(); setEscrito(novo);
      if (interesse) envio.mutate(interesse);
    },
  };
}
