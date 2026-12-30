"use client";

import { useEffect, useEffectEvent } from "react";
import { escreverFiltros, etiquetasDe, filtrosSchema, INTERVALOS, LEGENDAS, RESULTADOS, SEM_FILTROS, tirar, type CampoFiltro, type Etiqueta, type Intervalo } from "@/lib/filtros";
import type { Mascara } from "@/lib/mascara";
import { validar, type Erros } from "@/lib/regras";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { usePainelStore, verFiltros } from "@/stores/painel.store";
import type { FiltrosAvancados } from "@/types/consulta.types";
import type { CampoEscolha, CampoFormulario, CampoTexto } from "@/types/ecra.types";

const SEM_ERROS: Erros<typeof SEM_FILTROS> = {};
const MASCARAS: Record<Exclude<Intervalo, "data">, Mascara> = { ano: "ano", km: "km", preco: "euros", valor: "euros" };

/** O painel dos filtros avançados. Só filtra ao carregar em "Aplicar": o que está em uso vem do endereço, e quem filtra é a API. */
export function useFiltrosConsultas(emUso: FiltrosAvancados, filtrar: (f: FiltrosAvancados) => void) {
  const aberto = usePainelStore((s) => s.filtrosAbertos), { loja, escrito, erros, setEscrito, setErros, falhar } = useFormulario(SEM_FILTROS, SEM_ERROS);
  // Ao remover um filtro ou ao abrir um endereço já filtrado, os campos mostram o que está em uso.
  const chave = JSON.stringify(emUso), repor = useEffectEvent(() => { setEscrito(escreverFiltros(emUso)); setErros(SEM_ERROS); });
  useEffect(() => { repor(); }, [chave]);

  function aplicar() {
    const { dados, erros: falhas } = validar(filtrosSchema, escrito);
    if (!dados) return falhar(falhas);
    setErros(SEM_ERROS); filtrar(dados);
  }
  useAcoes(loja, {
    alterar: (id, valor) => { setEscrito((v) => ({ ...v, [id]: valor })); setErros((e) => ({ ...e, [id]: undefined })); },
    conferir: (id) => { const { erros: todos } = validar(filtrosSchema, escrito); setErros((e) => ({ ...e, [id]: todos[id as CampoFiltro] })); },
    avancar: aplicar,
  });

  const texto = (id: "nome" | "veiculo", rotulo: string, ajuda: string): CampoTexto => ({ id, rotulo, ajuda, valor: escrito[id], erro: erros[id], autoComplete: "off" });
  const limite = (i: Intervalo, lado: "Min" | "Max"): CampoTexto | CampoFormulario => {
    const id = `${i}${lado}` as const, comum = { id, rotulo: lado === "Min" ? "De" : "Até", valor: escrito[id], erro: erros[id] };
    return i === "data" ? { ...comum, tipo: "date" } : { ...comum, mascara: MASCARAS[i] };
  };
  const etiquetas = etiquetasDe(emUso);
  return {
    loja, aberto, alternar: () => verFiltros(!aberto),
    gerais: [texto("nome", "Nome ou número", "O nome que lhe deu, ou TA-…"), texto("veiculo", "Veículo", "Marca, modelo ou os dois"), { id: "resultado", rotulo: "Resultado", valor: escrito.resultado, opcoes: RESULTADOS, erro: erros.resultado }] satisfies (CampoTexto | CampoEscolha)[],
    intervalos: INTERVALOS.map((i) => ({ id: i, legenda: LEGENDAS[i], campos: [limite(i, "Min"), limite(i, "Max")] })),
    etiquetas, remover: (e: Etiqueta) => filtrar(tirar(emUso, e.campos)),
    /** Também limpa o que se escreveu e ainda não se aplicou. */ limpar: () => { setEscrito(SEM_FILTROS); setErros(SEM_ERROS); if (etiquetas.length) filtrar({}); },
    /** Há alguma coisa para limpar. */ comAlgo: etiquetas.length > 0 || Object.values(escrito).some(Boolean),
  };
}
