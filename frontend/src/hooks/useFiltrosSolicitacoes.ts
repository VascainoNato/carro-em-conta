"use client";

import { useEffect, useEffectEvent } from "react";
import { CAMPOS_SOLICITACOES, escreverFiltros, etiquetasDe, filtrosSolicitacoesSchema, NEGOCIOS, SEM_VALORES, SITUACOES, type CampoSolicitacoes, type EtiquetaSolicitacoes } from "@/lib/filtrosSolicitacoes";
import { mudarNoEndereco } from "@/lib/endereco";
import { validar, type Erros } from "@/lib/regras";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { useSolicitacaoStore, verFiltrosSolicitacoes } from "@/stores/solicitacao.store";
import type { CampoEscolha, CampoTexto } from "@/types/ecra.types";
import type { FiltroSolicitacoes } from "@/types/solicitacao.types";

const SEM_ERROS: Erros<typeof SEM_VALORES> = {};
/** O que se está a ver fica no endereço. O pedido destacado sai: já não é por ele que se veio. */
const filtrar = (f: FiltroSolicitacoes) => mudarNoEndereco({ ...Object.fromEntries(CAMPOS_SOLICITACOES.map((c) => [c, f[c] ?? null])), pedido: null });
export const limparFiltrosSolicitacoes = () => filtrar({});

/** O painel dos filtros do histórico. Só filtra ao carregar em "Aplicar", e quem filtra é a API. */
export function useFiltrosSolicitacoes(emUso: FiltroSolicitacoes) {
  const aberto = useSolicitacaoStore((s) => s.filtrosAbertos), { loja, escrito, erros, setEscrito, setErros, falhar } = useFormulario(SEM_VALORES, SEM_ERROS);
  // Ao remover um filtro ou ao abrir um endereço já filtrado, os campos mostram o que está em uso.
  const chave = JSON.stringify(emUso), repor = useEffectEvent(() => { setEscrito(escreverFiltros(emUso)); setErros(SEM_ERROS); });
  useEffect(() => { repor(); }, [chave]);
  useAcoes(loja, {
    alterar: (id, valor) => { setEscrito((v) => ({ ...v, [id]: valor })); setErros((e) => ({ ...e, [id]: undefined })); },
    conferir: (id) => { const { erros: todos } = validar(filtrosSolicitacoesSchema, escrito); setErros((e) => ({ ...e, [id]: todos[id as CampoSolicitacoes] })); },
    avancar: () => { const { dados, erros: falhas } = validar(filtrosSolicitacoesSchema, escrito); if (!dados) return falhar(falhas); setErros(SEM_ERROS); filtrar(dados); },
  });
  const data = (id: "dataMin" | "dataMax", rotulo: string): CampoTexto => ({ id, rotulo, tipo: "date", valor: escrito[id], erro: erros[id] }), etiquetas = etiquetasDe(emUso);
  return {
    loja, aberto, alternar: () => verFiltrosSolicitacoes(!aberto), etiquetas,
    escolhas: [{ id: "estado", rotulo: "Situação", valor: escrito.estado, opcoes: SITUACOES, erro: erros.estado }, { id: "operacao", rotulo: "Compra ou venda", valor: escrito.operacao, opcoes: NEGOCIOS, erro: erros.operacao }] satisfies CampoEscolha[],
    datas: [data("dataMin", "De"), data("dataMax", "Até")],
    remover: (e: EtiquetaSolicitacoes) => filtrar(Object.fromEntries(Object.entries(emUso).filter(([c]) => !e.campos.includes(c as CampoSolicitacoes)))),
    /** Também limpa o que se escreveu e ainda não se aplicou. */ limpar: () => { setEscrito(SEM_VALORES); setErros(SEM_ERROS); if (etiquetas.length) limparFiltrosSolicitacoes(); },
    comAlgo: etiquetas.length > 0 || Object.values(escrito).some(Boolean),
  };
}
