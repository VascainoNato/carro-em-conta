"use client";

import { useEffect, useEffectEvent } from "react";
import { alternarSituacao, escolhasPedidos, escreverPedidos, etiquetasPedidos, filtrosPedidosSchema, INTERVALOS_PEDIDOS, LEGENDAS_PEDIDOS, PEDIDOS_SEM_FILTROS, tirarDosPedidos, type EtiquetaPedidos } from "@/lib/filtrosPedidos";
import { validar, type Erros } from "@/lib/regras";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { usePedidosStore, verFiltrosPedidos } from "@/stores/pedidos.store";
import type { CampoEscolha, CampoFormulario, CampoTexto } from "@/types/ecra.types";
import type { FiltroPedidos } from "@/types/pedido.types";

const SEM_ERROS: Erros<typeof PEDIDOS_SEM_FILTROS> = {};

/** O painel dos filtros das solicitações da loja. Só filtra ao carregar em "Aplicar": o que está em uso vem do endereço, e quem filtra é a API. */
export function useFiltrosPedidos(emUso: FiltroPedidos, marcas: string[], filtrar: (f: FiltroPedidos) => void) {
  const aberto = usePedidosStore((s) => s.filtrosAbertos), { loja, escrito, erros, setEscrito, setErros, falhar } = useFormulario(PEDIDOS_SEM_FILTROS, SEM_ERROS);
  // Ao remover um filtro ou ao abrir um endereço já filtrado, os campos mostram o que está em uso.
  const chave = JSON.stringify(emUso), repor = useEffectEvent(() => { setEscrito(escreverPedidos(emUso)); setErros(SEM_ERROS); });
  useEffect(() => { repor(); }, [chave]);
  useAcoes(loja, {
    alterar: (id, valor) => { setEscrito((v) => ({ ...v, [id]: valor })); setErros((e) => ({ ...e, [id]: undefined })); },
    conferir: (id) => { const { erros: todos } = validar(filtrosPedidosSchema, escrito); setErros((e) => ({ ...e, [id]: todos[id as keyof typeof todos] })); },
    avancar: () => { const { dados, erros: falhas } = validar(filtrosPedidosSchema, escrito); if (!dados) return falhar(falhas); setErros(SEM_ERROS); filtrar(dados); },
  });
  const limite = (i: (typeof INTERVALOS_PEDIDOS)[number], lado: "Min" | "Max"): CampoTexto | CampoFormulario => {
    const id = `${i}${lado}` as const, comum = { id, rotulo: lado === "Min" ? "De" : "Até", valor: escrito[id], erro: erros[id] };
    return i === "data" ? { ...comum, tipo: "date" } : { ...comum, mascara: i };
  };
  const etiquetas = etiquetasPedidos(emUso);
  return {
    loja, aberto, alternar: () => verFiltrosPedidos(!aberto),
    situacao: { valores: escrito.estado ? escrito.estado.split(",") : [], erro: erros.estado, alternar: (s: string) => loja.getState().alterar("estado", alternarSituacao(escrito.estado, s)) },
    escolhas: escolhasPedidos(escrito.marca, marcas).map((c): CampoEscolha => ({ ...c, valor: escrito[c.id], erro: erros[c.id] })),
    intervalos: INTERVALOS_PEDIDOS.map((i) => ({ id: i, legenda: LEGENDAS_PEDIDOS[i], campos: [limite(i, "Min"), limite(i, "Max")] })),
    etiquetas, remover: (e: EtiquetaPedidos) => filtrar(tirarDosPedidos(emUso, e.campos)),
    /** Também limpa o que se escreveu e ainda não se aplicou. */ limpar: () => { setEscrito(PEDIDOS_SEM_FILTROS); setErros(SEM_ERROS); if (etiquetas.length) filtrar({}); },
    comAlgo: etiquetas.length > 0 || JSON.stringify(escrito) !== JSON.stringify(PEDIDOS_SEM_FILTROS),
  };
}
