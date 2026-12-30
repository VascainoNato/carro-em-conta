"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ErroHttp } from "@/lib/http";
import { abrirPendente, guardarPendente } from "@/services/consulta.service";
import { mudarPendente, usePendenteStore } from "@/stores/pendente.store";
import type { NovaConsulta } from "@/types/consulta.types";
import { montarConsulta } from "./useConsultas";
import { PEDIDO_CONTA } from "./useConta";

/** Mal a sessão abre, passa a consulta guardada para o histórico. Se falhar, a pessoa entra na mesma. */
export async function trazerPendente() {
  try {
    const c = await abrirPendente();
    mudarPendente({ guardada: false, href: c && montarConsulta(c, new Date()).href, falhou: false });
  } catch { mudarPendente({ falhou: usePendenteStore.getState().guardada }); } // Sem se saber de nenhuma guardada, não há o que avisar.
}

/** O resultado é só para quem tem sessão. Sem ela, a consulta fica guardada e pede-se para criar conta ou iniciar sessão. */
export function usePendente() {
  const cliente = useQueryClient(), [aberta, setAberta] = useState(false);
  const { mutate, isPending, error, reset } = useMutation({ mutationFn: guardarPendente, meta: { discreto: true }, onSuccess: () => { mudarPendente({ guardada: true }); setAberta(true); } });
  // O Next guarda o estado das páginas de onde se sai.
  useEffect(() => () => { setAberta(false); reset(); }, [reset]);
  return {
    aGuardar: isPending, erro: error?.message ?? null, janela: { aberta, fechar: () => setAberta(false) },
    exigirConta: (pedido: NovaConsulta, seguir: () => void) => {
      reset();
      // Sem resposta da API não se sabe: segue, e o pedido do resultado diz o que falhou.
      cliente.ensureQueryData(PEDIDO_CONTA).then((conta) => { if (conta) seguir(); else mutate(pedido); }, seguir);
    },
    /** A sessão acabou com o formulário aberto. */
    aoFalhar: (pedido: NovaConsulta) => (e: Error) => {
      if (!(e instanceof ErroHttp && e.codigo === "SEM_SESSAO")) return;
      cliente.setQueryData(PEDIDO_CONTA.queryKey, null);
      mutate(pedido);
    },
  };
}
