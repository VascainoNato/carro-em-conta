"use client";

import { useQuery } from "@tanstack/react-query";
import { capitalizar } from "@/lib/formatar";
import { etiquetasZona, FILTROS, lerFiltrosZona, NADA, ROTULOS, semFiltro, type EscritoZona, type EtiquetaZona, type NomeFiltro } from "@/lib/filtrosZona";
import { TODOS_MODELOS } from "@/lib/intervalo";
import type { Erros } from "@/lib/regras";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { useZonaStore, verZona } from "@/stores/zona.store";
import type { CampoEscolha, CampoFormulario } from "@/types/ecra.types";
import { aplicarEscolha, COMBUSTIVEIS, montarEscolhas, VAZIO } from "./useAvaliacao";
import { PEDIDO_CATALOGO } from "./useCatalogo";

const SEM_ERROS: Erros<EscritoZona> = {}, ESCOLHER = { valor: "", rotulo: "Escolher" };
const COMBUSTIVEL = [ESCOLHER, ...COMBUSTIVEIS.slice(1)], CAIXA = [ESCOLHER, ...["manual", "automatica"].map((valor) => ({ valor, rotulo: capitalizar(valor) }))];

/** Os filtros avançados do Mercado. Só filtra ao carregar em "Aplicar", e quem filtra é a API. */
export function useFiltrosZona() {
  const { filtros: emUso, filtrosAbertos: aberto } = useZonaStore(), { data: catalogo = [], error } = useQuery({ ...PEDIDO_CATALOGO, enabled: aberto });
  const { loja, escrito: v, erros, setEscrito, setErros, falhar } = useFormulario(NADA, SEM_ERROS);

  function aplicar() {
    const { filtros, erros: falhas } = lerFiltrosZona(v);
    if (!filtros) return falhar(falhas);
    setErros(SEM_ERROS); verZona({ filtros });
  }
  function alterar(id: string, valor: string) {
    setEscrito((x) => {
      if (id !== "marca" && id !== "grupo") return { ...x, [id]: valor };
      // Ao escolher a marca, contam logo todos os modelos dela.
      const { marca, grupo, modelo } = aplicarEscolha({ ...VAZIO, marca: x.marca, grupo: x.grupo, modelo: x.modelo }, id, valor, catalogo);
      return { ...x, marca, ...(id === "marca" && valor ? { grupo: TODOS_MODELOS, modelo: TODOS_MODELOS } : { grupo, modelo }) };
    });
    setErros((e) => ({ ...e, [id]: undefined }));
  }
  useAcoes(loja, { alterar, avancar: aplicar });

  const limites = (c: "ano" | "km" | "preco"): CampoFormulario[] => (["Min", "Max"] as const).map((l) => ({ id: `${c}${l}`, rotulo: l === "Min" ? "De" : "Até", mascara: c === "preco" ? "euros" : c, valor: v[`${c}${l}`], erro: erros[`${c}${l}`] }));
  const campos: Record<NomeFiltro, (CampoEscolha | CampoFormulario)[]> = {
    carro: montarEscolhas({ ...VAZIO, marca: v.marca, grupo: v.grupo, modelo: v.modelo }, catalogo, erros, true),
    combustivel: [{ id: "combustivel", rotulo: "Combustível", valor: v.combustivel, opcoes: COMBUSTIVEL, erro: erros.combustivel }], caixa: [{ id: "caixa", rotulo: "Caixa", valor: v.caixa, opcoes: CAIXA, erro: erros.caixa }],
    ano: limites("ano"), km: limites("km"), preco: limites("preco"),
  };
  const etiquetas = etiquetasZona(emUso);
  return {
    loja, aberto, alternar: () => verZona({ filtrosAbertos: !aberto }), etiquetas, erro: catalogo.length ? null : error?.message ?? null,
    filtros: FILTROS.map((f) => ({ id: `${f}Ligado`, rotulo: ROTULOS[f], ligado: Boolean(v[`${f}Ligado`]), campos: campos[f], /** De e até, lado a lado. */ lado: f === "ano" || f === "km" || f === "preco" })),
    remover: ({ id }: EtiquetaZona) => { alterar(`${id}Ligado`, ""); verZona({ filtros: semFiltro(emUso, id) }); },
    limpar: () => { setEscrito(NADA); setErros(SEM_ERROS); verZona({ filtros: {} }); },
    comAlgo: etiquetas.length > 0 || Object.values(v).some(Boolean),
  };
}
