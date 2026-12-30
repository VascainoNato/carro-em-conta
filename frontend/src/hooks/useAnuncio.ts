"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ErroHttp } from "@/lib/http";
import { escreverEuros, type Mascara } from "@/lib/mascara";
import { regras, validar, type Erros } from "@/lib/regras";
import { montarLeitura } from "@/lib/vistaAnuncio";
import { montarAvaliacao, montarLojista } from "@/lib/vistaAvaliacao";
import { lerAnuncio } from "@/services/anuncioColado.service";
import { avaliar } from "@/services/avaliacao.service";
import { obterVisto } from "@/services/consulta.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import type { LeituraAnuncio } from "@/types/anuncioColado.types";
import type { EntradaAvaliacao, GrupoCampos, MarcaCatalogo } from "@/types/avaliacao.types";
import type { ContasConsulta, NovaConsulta } from "@/types/consulta.types";
import type { CampoFormulario, CampoTexto, Opcao } from "@/types/ecra.types";
import type { PassoAnuncio } from "@/types/percurso.types";
import type { PedidoPartilha } from "@/types/partilha.types";
import { z } from "zod";
import { aplicarEscolha, COMBUSTIVEIS, lerCarro, montarEscolhas, montarResumo, OPCOES_CAIXA, preencherCom, semErrosDe, valoresDe, VAZIO, type Valores } from "./useAvaliacao";
import { PEDIDO_CATALOGO } from "./useCatalogo";
import { useConsultaGuardada } from "./useConsultaGuardada";
import { usePasso } from "./usePasso";
import { usePendente } from "./usePendente";

export interface ValoresAnuncio extends Valores { link: string; texto: string }
export const VAZIO_ANUNCIO: ValoresAnuncio = { ...VAZIO, link: "", texto: "" };
const SEM_ERROS: Erros<ValoresAnuncio> = {};
const PASSOS = ["link", "carro", "resultado"] as const;
/** O que distingue este separador no endereço. */
const NO_ENDERECO = "ver=anuncio";
/** O mesmo limite que a API confere. */
const MAXIMO_TEXTO = 10_000;
const LINK = z.object({ link: regras.texto(1, 1000, "Cole o link completo do anúncio.") }), PRECO = z.object({ preco: regras.preco("Indique o preço do anúncio.") });

type Separador = "carros" | "anuncio";
const SEPARADORES: Opcao<Separador>[] = [{ valor: "carros", rotulo: "Comparar veículos" }, { valor: "anuncio", rotulo: "Avaliar um anúncio" }];
/** O separador vai no endereço, para uma consulta guardada abrir no sítio certo. */
export function useSeparadorComparar() {
  const separador: Separador = useSearchParams().get("ver") === "anuncio" ? "anuncio" : "carros";
  return { separador, separadores: SEPARADORES, mudar: (s: Separador) => window.history.replaceState(null, "", s === "anuncio" ? `/comparar?${NO_ENDERECO}` : "/comparar") };
}

/** Passa para o formulário o que se leu. O link e o texto ficam como a pessoa os colou. */
export function valoresDoAnuncio({ carro: c }: Pick<LeituraAnuncio, "carro">, catalogo: MarcaCatalogo[]): Valores {
  const { marca, modelo, preco, ano, km, combustivel, caixa } = c;
  // Um modelo a null seria "todos os modelos", e um anúncio é de um só carro: fica por escolher.
  return { ...preencherCom({ marca: marca ?? "", modelo: modelo ?? "", ano, km: km ?? undefined, combustivel, caixa }, catalogo), preco: escreverEuros(preco) };
}
/** Valida o carro e o preço. Só devolve a entrada quando não falta nada. */
export function lerEntrada(v: Valores): { entrada?: EntradaAvaliacao; erros: Erros<Valores> } {
  const { carro, erros } = lerCarro(v), preco = validar(PRECO, v);
  if (!carro || !preco.dados) return { erros: { ...erros, ...preco.erros } };
  return { erros, entrada: { operacao: "comprar", ...carro, preco: preco.dados.preco, reparacao: 0 } };
}

interface PedidoAnuncio { entrada: EntradaAvaliacao; link: string; /** Só quando a loja as juntou depois. */ contas: ContasConsulta | null; /** A consulta já feita que se quer abrir. */ consulta?: string }
async function pedirResultado({ entrada, link, consulta }: PedidoAnuncio) {
  const visto = consulta && await obterVisto("anuncio", consulta);
  return visto ? { ...visto, visto: true } : { avaliacao: await avaliar(entrada, link), simulacao: null, visto: false };
}

/** Cola-se o link, confirma-se o carro e vê-se onde o anúncio fica no mercado. */
export function useAnuncio() {
  const { loja, escrito: v, erros, setEscrito, setErros, falhar, limpar } = useFormulario<ValoresAnuncio, Erros<ValoresAnuncio>>(VAZIO_ANUNCIO, SEM_ERROS);
  /** O que se leu do link que está no campo. Null enquanto não se leu ou se o link mudou. */
  const [lido, setLido] = useState<LeituraAnuncio | null>(null);
  /** O carro já está no formulário, para confirmar. */
  const [preenchido, setPreenchido] = useState(false);
  const [pedido, ir] = usePasso(PASSOS, NO_ENDERECO);
  const consulta = useQuery(PEDIDO_CATALOGO), catalogo = consulta.data ?? [];
  const leitura = useMutation({ mutationFn: lerAnuncio, meta: { discreto: true } }), envio = useMutation({ mutationFn: pedirResultado });
  const { reset: limparLeitura } = leitura, { reset: limparResultado } = envio;
  const { escolhida, atual, numero, recusa, aProcurar, guardar } = useConsultaGuardada("anuncio", { pronto: !consulta.isPending, abrir: ({ id, entrada, link, contas }) => {
    limpar(); setLido(null); setPreenchido(true);
    setEscrito({ ...VAZIO_ANUNCIO, ...valoresDe({ entrada, contas: null }, catalogo), link });
    // Só se vê: não volta a guardar, para a lista manter o que se respondeu nesse dia.
    envio.mutate({ entrada, link, contas, consulta: id });
  } });
  const aAbrir = pedido === "resultado" && !envio.data && (aProcurar || (escolhida !== undefined && !envio.isError));
  const reporTudo = () => { limpar(); setLido(null); setPreenchido(false); limparLeitura(); limparResultado(); };

  // O Next guarda o estado das páginas de onde se sai. Ao sair, limpa tudo: o texto colado pode ter contactos.
  useEffect(() => () => { limpar(); setLido(null); setPreenchido(false); limparLeitura(); limparResultado(); }, [limpar, limparLeitura, limparResultado]);

  const pendente = usePendente();
  // O endereço pode pedir um passo a que ainda não se chegou, por exemplo depois de atualizar a página.
  const passo: PassoAnuncio = pedido === "resultado" && (envio.data || aAbrir) ? "resultado" : pedido !== "link" && preenchido ? "carro" : "link";
  /** O anúncio não está na nossa base: pede-se o título ou o texto. */
  const pedeTexto = lido !== null && !lido.encontrado;

  useAcoes(loja, {
    alterar: (id: string, valor: string) => {
      setEscrito((x) => (id === "link" ? { ...x, link: valor } : id === "texto" ? { ...x, texto: valor } : { ...x, ...aplicarEscolha(x, id, valor, catalogo) }));
      setErros((x) => ({ ...x, ...(id === "link" || id === "texto" ? { [id]: undefined } : semErrosDe(id)) }));
      if (id === "link") { setLido(null); setPreenchido(false); }
      limparResultado();
    },
    avancar: () => {
      if (passo === "link") {
        // Voltou atrás sem mudar nada: não se perde o que já corrigiu.
        if (preenchido && !v.texto) return ir("carro");
        const { dados, erros: faltas } = validar(LINK, v);
        if (!dados) return falhar(faltas);
        setErros({});
        return leitura.mutate({ link: dados.link, texto: pedeTexto ? v.texto : "" }, {
          onSuccess: (r) => {
            setLido(r);
            // À primeira, o que não está na base pede o texto. Depois disso segue, mesmo sem ele.
            if (!r.encontrado && !pedeTexto) return;
            // O texto já serviu: sai do ecrã e da memória.
            setEscrito({ ...VAZIO_ANUNCIO, ...valoresDoAnuncio(r, catalogo), link: r.link });
            setPreenchido(true); ir("carro");
          },
          onError: (e) => { const campo = e instanceof ErroHttp && e.campos.find((c) => c.campo === "link" || c.campo === "texto"); if (campo) falhar({ [campo.campo]: campo.mensagem }); },
        });
      }
      const { entrada, erros: faltas } = lerEntrada(v);
      if (!entrada) return falhar(faltas);
      setErros({});
      const nova: NovaConsulta = { tipo: "anuncio", entrada, link: v.link, contas: null };
      pendente.exigirConta(nova, () => envio.mutate({ entrada, link: v.link, contas: null }, { onSuccess: () => { guardar(nova); ir("resultado"); }, onError: pendente.aoFalhar(nova) }));
    },
  });

  const numeros = (id: "ano" | "km" | "preco", rotulo: string, mascara: Mascara): CampoFormulario => ({ id, rotulo, mascara, valor: v[id], erro: erros[id] });
  const { data, variables } = envio, erroLeitura = leitura.error instanceof ErroHttp && leitura.error.campos.length ? null : leitura.error?.message;
  const grupos: GrupoCampos[] = passo === "link" ? [] : [
    { titulo: "Modelo", campos: montarEscolhas(v, catalogo, erros) },
    { titulo: "Dados do anúncio", campos: [
      numeros("preco", "Preço do anúncio", "euros"), numeros("ano", "Ano", "ano"), numeros("km", "Quilómetros (opcional)", "km"),
      { id: "combustivel", rotulo: "Combustível (opcional)", valor: v.combustivel, opcoes: COMBUSTIVEIS }, { id: "caixa", rotulo: "Caixa (opcional)", valor: v.caixa, opcoes: OPCOES_CAIXA },
    ] },
  ];
  const camposLink: CampoTexto[] = passo !== "link" ? [] : [
    { id: "link", rotulo: "Link do anúncio", valor: v.link, erro: erros.link, autoComplete: "off", ajuda: "Copie-o da página do anúncio, em qualquer site." },
    ...(pedeTexto ? [{ id: "texto", rotulo: "Título ou texto do anúncio (opcional)", valor: v.texto, erro: erros.texto, area: true, linhas: 6, maximo: MAXIMO_TEXTO, ajuda: "Lemos só os dados do veículo. O texto não fica guardado." }] : []),
  ];
  return {
    loja, passo, ir, aAbrir, consulta: escolhida, atual, numero, recusa, visto: data?.visto ?? false, camposLink, pedeTexto, grupos,
    leitura: passo === "carro" && lido ? montarLeitura(lido) : null,
    resumo: passo === "link" ? null : [...montarResumo(v, catalogo), { rotulo: "Preço do anúncio", valor: v.preco ? `${v.preco} €` : null }],
    vista: !data || !variables ? null : variables.contas ? montarLojista(variables.entrada, data.avaliacao, variables.contas, data.simulacao, variables.link) : montarAvaliacao(variables.entrada, data.avaliacao, variables.link),
    partilha: data && variables ? { tipo: "avaliacao", consulta: variables.consulta, entrada: variables.entrada, anuncio: variables.link, contas: variables.contas && { perfil: "lojista", ...variables.contas, mediana: null } } satisfies PedidoPartilha : null,
    aLer: leitura.isPending, aEnviar: leitura.isPending || envio.isPending || pendente.aGuardar, guardada: pendente.janela,
    erro: pendente.erro ?? erroLeitura ?? envio.error?.message ?? consulta.error?.message ?? null,
    recomecar: () => ir("link", reporTudo),
  };
}
