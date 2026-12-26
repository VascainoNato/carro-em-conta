"use client";

import { useQuery } from "@tanstack/react-query";
import { formatarData, nomeFonte } from "@/lib/formatar";
import { ErroHttp } from "@/lib/http";
import { obterHealth } from "@/services/health.service";
import type { EstadoFonte, Health, ItemEstado, PainelEstado, Situacao } from "@/types/health.types";

const TEXTOS: Record<Situacao, string> = { ok: "A funcionar", falha: "Sem resposta", "a-verificar": "A verificar" };

const servico = (id: string, nome: string, situacao: Situacao): ItemEstado => ({ id, nome, situacao, texto: TEXTOS[situacao] });

function tratarFonte(f: EstadoFonte): ItemEstado {
  const base = { id: f.nome, nome: nomeFonte(f.nome) };
  if (!f.autorizada) return { ...base, situacao: "falha", texto: "Sem autorização" };
  if (!f.ultimaRecolha) return { ...base, situacao: "a-verificar", texto: "Sem recolhas" };
  return { ...base, situacao: "ok", texto: `Recolha de ${formatarData(f.ultimaRecolha)}` };
}

export function montarPainel(dados: Health | undefined, erro: Error | null): PainelEstado {
  if (erro) {
    // Se a API respondeu com um erro, está viva: o problema está no que vem depois dela.
    const apiViva = erro instanceof ErroHttp && erro.codigo !== "API_INDISPONIVEL";
    const bancoEmBaixo = erro instanceof ErroHttp && erro.codigo === "BANCO_INDISPONIVEL";
    return {
      ambiente: null,
      servicos: [servico("api", "API", apiViva ? "ok" : "falha"), servico("banco", "Base de dados", bancoEmBaixo ? "falha" : "a-verificar")],
      fontes: [],
    };
  }
  const situacao = dados ? "ok" : "a-verificar";
  return {
    ambiente: dados?.ambiente ?? null,
    servicos: [servico("api", "API", situacao), servico("banco", "Base de dados", situacao)],
    fontes: dados?.fontes.map(tratarFonte) ?? [],
  };
}

export function useHealth(): PainelEstado {
  const { data, error } = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => obterHealth(signal),
    refetchInterval: 30_000,
    retry: false,
    meta: { discreto: true },
  });
  return montarPainel(data, error);
}
