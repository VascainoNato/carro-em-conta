"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { detalheFiltro, nomeModelo } from "@/lib/formatar";
import { obterSugestoes, pesquisar } from "@/services/pesquisa.service";
import type { Filtro } from "@/types/mercado.types";
import { useAtraso } from "./useAtraso";

const idFiltro = (f: Filtro) => `${f.marca}|${f.modelo}`;

export function usePesquisa(aoEncontrar: (f: Filtro) => void) {
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const procurado = useAtraso(texto.trim());
  const { data: sugestoes = [] } = useQuery({
    queryKey: ["sugestoes", procurado],
    queryFn: ({ signal }) => obterSugestoes(procurado, signal),
    enabled: aberto && procurado.length >= 2,
  });
  const envio = useMutation({
    mutationFn: pesquisar,
    onSuccess: ({ filtro }) => { if (filtro) aceitar(filtro); },
  });

  function aceitar(f: Filtro) {
    setAberto(false); setTexto(""); aoEncontrar(f);
  }
  const semModelo = envio.isSuccess && !envio.data.filtro;
  return {
    texto,
    sugestoes: aberto && texto.trim().length >= 2 ? sugestoes.map((f) => ({ id: idFiltro(f), nome: nomeModelo(f), detalhe: detalheFiltro(f) })) : [],
    aPesquisar: envio.isPending,
    mensagem: envio.isError ? envio.error.message : semModelo ? "Não encontrámos esse modelo. Experimente só a marca e o modelo." : null,
    escrever: (t: string) => { setTexto(t); setAberto(true); if (!envio.isIdle) envio.reset(); },
    enviar: () => { if (texto.trim().length >= 2) { setAberto(false); envio.mutate(texto.trim()); } },
    escolher: (id: string) => { const f = sugestoes.find((s) => idFiltro(s) === id); if (f) aceitar(f); },
  };
}
