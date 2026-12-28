"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { perfilDe } from "@/lib/permissoes";
import { dadosQueSeguem, localDe, textoEnviados } from "@/lib/vistaStands";
import { enviarAStands, obterStands } from "@/services/preferencias.service";
import { abrirStands, alternarStand, reporStands, useStandsStore } from "@/stores/stands.store";
import type { EntradaAvaliacao } from "@/types/avaliacao.types";
import { useConta } from "./useConta";

/** Enviar esta consulta a stands da zona. Null quando não há nenhum, quando a pessoa escolheu nunca partilhar ou quando a opção não é para esta conta. */
export function useStands(consulta: string | null, entrada: EntradaAvaliacao | null) {
  const cliente = useQueryClient(), { conta } = useConta(), { aberta, retirados } = useStandsStore(), chave = ["stands", conta?.id, consulta];
  const { data } = useQuery({ queryKey: chave, queryFn: ({ signal }) => obterStands(consulta!, signal), enabled: !!consulta && !!conta && perfilDe(conta) === "particular" && !!entrada?.modelo, retry: false, staleTime: 60_000, meta: { discreto: true } });
  const envio = useMutation({ mutationFn: (ids: string[]) => enviarAStands(consulta!, ids), meta: { discreto: true }, onSuccess: (novo) => { cliente.setQueryData(chave, novo); reporStands(); } });
  useEffect(() => reporStands, []);
  if (!conta || !entrada || !data?.stands.length) return null;
  const porEnviar = data.stands.filter((s) => !s.enviadoEm), escolhidos = porEnviar.filter((s) => !retirados.includes(s.id)).map((s) => s.id);
  return {
    enviados: textoEnviados(data.stands), faltam: porEnviar.length > 0, aberta, abrir: abrirStands, alternar: alternarStand,
    stands: porEnviar.map((s) => ({ id: s.id, nome: s.nome, local: localDe(s), escolhido: escolhidos.includes(s.id) })), seguem: dadosQueSeguem(conta, entrada), quantos: escolhidos.length,
    aEnviar: envio.isPending, erro: envio.error?.message ?? null, enviar: () => { if (escolhidos.length && !envio.isPending) envio.mutate(escolhidos); }, fechar: () => { envio.reset(); reporStands(); },
  };
}
