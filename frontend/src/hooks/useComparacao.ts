"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { regras, validar, type Erros } from "@/lib/regras";
import { idModelo, montarComparacao } from "@/lib/vistaComparacao";
import { obterCatalogo } from "@/services/avaliacao.service";
import { obterVisto } from "@/services/consulta.service";
import { compararModelos } from "@/services/mercado.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import type { GrupoCampos, MarcaCatalogo } from "@/types/avaliacao.types";
import type { Filtro } from "@/types/mercado.types";
import type { PedidoPartilha } from "@/types/partilha.types";
import { aplicarEscolha, CARRO, COMBUSTIVEIS, montarEscolhas, preencherCom, soOPrimeiro, VAZIO, type Valores } from "./useAvaliacao";
import { useConsultaGuardada } from "./useConsultaGuardada";
import { usePasso } from "./usePasso";
import { usePesquisa } from "./usePesquisa";

export const MAXIMO = 3;
const MINIMO = 2;
const INICIO: Valores[] = [VAZIO, VAZIO];
const SEM_ERROS: Erros<Valores>[] = [];
const PASSOS = ["modelos", "resultado"] as const;
const MODELO = CARRO.pick({ marca: true, grupo: true, modelo: true, combustivel: true }).extend({ ano: regras.anoOpcional });

const nomeCurto = (v: Valores) => [v.grupo.startsWith(v.marca) ? v.grupo : `${v.marca} ${v.grupo}`.trim(), v.ano].filter(Boolean).join(", ");

/** Valida os modelos escolhidos. Só devolve os filtros quando estão todos certos e são diferentes. */
export function lerModelos(lista: Valores[]): { filtros?: Filtro[]; erros: Erros<Valores>[] } {
  const lidos = lista.map((v) => validar(MODELO, v));
  const filtros = lidos.map(({ dados: d }) => d && { marca: d.marca, modelo: d.modelo, ano: d.ano, combustivel: d.combustivel });
  const ids = filtros.map((f) => f && idModelo(f));
  const erros = lidos.map(({ erros: e }, i): Erros<Valores> => {
    const igual = ids[i] ? ids.indexOf(ids[i]) : i;
    return igual < i ? { ano: `Este é igual ao ${igual + 1}.º modelo. Mude o modelo ou o ano.` } : soOPrimeiro(e);
  });
  return erros.some((e) => Object.keys(e).length) ? { erros } : { erros, filtros: filtros.filter((f) => f !== undefined) };
}

async function pedirComparacao({ modelos, consulta }: { modelos: Filtro[]; /** A comparação já feita que se quer abrir. */ consulta?: string }) {
  const visto = consulta && await obterVisto("comparacao", consulta);
  return visto ? { ...visto, visto: true } : { modelos: await compararModelos(modelos), visto: false };
}

export function useComparacao() {
  const { loja, escrito: lista, erros, setEscrito: setLista, setErros, falhar, limpar: limparFormulario } = useFormulario<Valores[], Erros<Valores>[]>(INICIO, SEM_ERROS);
  const [preenchido, setPreenchido] = useState<string | null>(null);
  const [pedido, ir] = usePasso(PASSOS);
  const consulta = useQuery({ queryKey: ["catalogo"], queryFn: ({ signal }) => obterCatalogo(signal) });
  const envio = useMutation({ mutationFn: pedirComparacao });
  const { reset: limparResultado } = envio;
  const catalogo: MarcaCatalogo[] = consulta.data ?? [];
  const { escolhida, atual, aProcurar, guardar } = useConsultaGuardada("comparacao", { pronto: !consulta.isPending, abrir: ({ id, modelos }) => {
    limparFormulario(); setPreenchido(null);
    setLista(modelos.map((f) => preencherCom(f, catalogo)));
    // Só se vê: não volta a guardar, para a lista manter o que se respondeu nesse dia.
    envio.mutate({ modelos, consulta: id });
  } });
  const aAbrir = pedido === "resultado" && !envio.data && (aProcurar || (escolhida !== undefined && !envio.isError));
  const livre = lista.findIndex((v) => !v.marca);
  const limpar = () => { limparFormulario(); setPreenchido(null); limparResultado(); };
  const mudar = (nova: Valores[]) => { setLista(nova); setPreenchido(null); limparResultado(); };

  // O Next guarda o estado das páginas de onde se sai. Ao sair, limpa tudo para começar do zero.
  useEffect(() => () => { limparFormulario(); setPreenchido(null); limparResultado(); }, [limparFormulario, limparResultado]);

  const { mensagem, ...pesquisa } = usePesquisa((f) => {
    const v = preencherCom(f, catalogo), i = livre < 0 ? lista.length : livre;
    mudar(livre < 0 ? [...lista, v] : lista.map((x, j) => (j === i ? v : x)));
    setErros([]);
    setPreenchido(`Preenchemos o ${i + 1}.º modelo: ${nomeCurto(v)}.`);
  });

  useAcoes(loja, {
    alterar: (id: string, valor: string) => {
      const [i, campo] = [Number(id.split(".")[0]), id.split(".")[1]];
      mudar(lista.map((v, j) => (j === i ? aplicarEscolha(v, campo, valor, catalogo) : v)));
      setErros(erros.map((e, j) => (j === i ? { ...e, [campo]: undefined } : e)));
    },
    avancar: () => {
      const r = lerModelos(lista);
      if (!r.filtros) return falhar(r.erros);
      setErros(r.erros);
      envio.mutate({ modelos: r.filtros }, { onSuccess: (_d, { modelos }) => { guardar({ tipo: "comparacao", modelos }); ir("resultado"); } });
    },
  });

  return {
    passo: pedido === "resultado" && (envio.data || aAbrir) ? "resultado" as const : "modelos" as const,
    loja, ir, aAbrir, consulta: escolhida, atual, visto: envio.data?.visto ?? false,
    grupos: lista.map((v, i): GrupoCampos => ({
      titulo: `${i + 1}.º modelo`,
      campos: [
        ...montarEscolhas(v, catalogo, erros[i] ?? {}),
        { id: "ano", rotulo: "Ano (opcional)", mascara: "ano" as const, valor: v.ano, erro: erros[i]?.ano },
        { id: "combustivel", rotulo: "Combustível (opcional)", valor: v.combustivel, opcoes: COMBUSTIVEIS },
      ].map((c) => ({ ...c, id: `${i}.${c.id}` })),
      retirar: lista.length > MINIMO ? () => { mudar(lista.filter((_, j) => j !== i)); setErros(erros.filter((_, j) => j !== i)); } : undefined,
    })),
    resumo: lista.map((v, i) => ({ rotulo: `${i + 1}.º modelo`, valor: nomeCurto(v) || null })),
    juntar: lista.length < MAXIMO ? () => mudar([...lista, VAZIO]) : null,
    pesquisa: { ...pesquisa, mensagem: mensagem ?? preenchido, desativado: livre < 0 && lista.length >= MAXIMO },
    vista: envio.data ? montarComparacao(envio.data.modelos) : null,
    partilha: envio.data && envio.variables ? { tipo: "comparacao", ...envio.variables } satisfies PedidoPartilha : null,
    aEnviar: envio.isPending,
    erro: envio.error?.message ?? consulta.error?.message ?? null,
    recomecar: () => ir("modelos", limpar),
  };
}
