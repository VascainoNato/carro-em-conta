"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { mudarPreferencias, obterPreferencias } from "@/services/preferencias.service";
import { usePainelStore, verSeparadorConta } from "@/stores/painel.store";
import type { Opcao } from "@/types/ecra.types";
import type { PartilhaStands, Preferencias } from "@/types/stands.types";
import { useConta } from "./useConta";

const STANDS: Opcao<PartilhaStands>[] = [{ valor: "perguntar", rotulo: "Perguntar" }, { valor: "nunca", rotulo: "Nunca" }];
const EXPLICACAO: Record<PartilhaStands, string> = {
  perguntar: "Em cada compra ou venda, pode pedir propostas. Só enviamos depois de escolher a zona e autorizar.",
  nunca: "A opção deixa de aparecer nos resultados. Os pedidos que já fez continuam até os encerrar.",
};

/** As escolhas da conta. Guardam-se logo, uma a uma. */
export function usePreferencias() {
  const cliente = useQueryClient(), { conta } = useConta(), chave = ["preferencias", conta?.id];
  // O tipo de conta muda o que se aplica, por isso faz parte do pedido.
  const { data } = useQuery({ queryKey: [...chave, conta?.tipo], queryFn: ({ signal }) => obterPreferencias(signal), enabled: !!conta, retry: false, meta: { discreto: true } });
  const { mutate, isPending, isSuccess, error, variables } = useMutation({
    mutationFn: mudarPreferencias, meta: { discreto: true },
    onSuccess: (novas) => { cliente.setQueryData([...chave, conta?.tipo], novas); void cliente.invalidateQueries({ queryKey: ["solicitacoes"] }); },
  });
  const v: Preferencias | undefined = data && { ...data, ...(isPending && variables) };
  return {
    stands: v?.stands ? { valor: v.stands, opcoes: STANDS, explicacao: EXPLICACAO[v.stands], mudar: (stands: PartilhaStands) => mutate({ stands }) } : null,
    resumo: v && v.resumo !== null ? { valor: v.resumo, mudar: (resumo: boolean) => mutate({ resumo }) } : null,
    pedidos: v && v.pedidos !== null ? { valor: v.pedidos, mudar: (pedidos: boolean) => mutate({ pedidos }) } : null,
    guardado: isSuccess, erro: error?.message ?? null,
  };
}

const SEPARADORES: Opcao<"dados" | "preferencias">[] = [{ valor: "dados", rotulo: "Dados da conta" }, { valor: "preferencias", rotulo: "Preferências" }];
/** Os separadores de "Editar conta". Quem não tem nada para escolher não os vê. O link "#preferencias" abre logo no segundo. */
export function useSeparadorConta() {
  const { stands, resumo, pedidos } = usePreferencias(), escolhido = usePainelStore((s) => s.separadorConta);
  // Ao sair da página volta ao primeiro: quem carrega em "Editar conta" espera os dados.
  useEffect(() => { if (location.hash === "#preferencias") verSeparadorConta("preferencias"); return () => verSeparadorConta("dados"); }, []);
  const ha = !!stands || !!resumo || !!pedidos;
  return { separador: ha ? escolhido : "dados", separadores: ha ? SEPARADORES : null, mudar: verSeparadorConta };
}
