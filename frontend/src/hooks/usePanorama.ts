"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { montarBarras } from "@/lib/escalas";
import { formatarData, formatarEuros, formatarNumero, nomeGrupo, nomeModelo, plural } from "@/lib/formatar";
import { perfilDe } from "@/lib/permissoes";
import { caminhoDe, comCarro } from "@/lib/percurso";
import { pontosAno, pontosKm, textoFaixa } from "@/lib/vistaMercado";
import { obterCatalogo } from "@/services/avaliacao.service";
import { obterEvolucao, obterMercado } from "@/services/mercado.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { usePainelStore } from "@/stores/painel.store";
import type { MarcaCatalogo } from "@/types/avaliacao.types";
import type { Consulta } from "@/types/consulta.types";
import type { CampoEscolha, VistaModelo } from "@/types/ecra.types";
import type { Evolucao, Filtro, Mercado, PontoAno } from "@/types/mercado.types";
import type { Operacao } from "@/types/simulacao.types";
import { aplicarEscolha, comecarPelo, modelosDe, montarEscolhas, preencherCom, SEM_ERROS, VAZIO, type Valores } from "./useAvaliacao";
import { useConta } from "./useConta";
import { pedidoConsultas } from "./useConsultaGuardada";
import { carrosDe } from "./useConsultas";
import { useVeiculos } from "./useMercado";

type Modelo = Pick<Filtro, "marca" | "modelo" | "ano">;
const idDe = (m: Modelo) => `${m.marca}|${m.modelo}`;
const semRepetir = (lista: Modelo[]) => [...new Map(lista.map((m) => [idDe(m), { marca: m.marca, modelo: m.modelo }])).values()];

const NO_ECRA = 6, CONSULTADOS = 3, SUGESTOES = 4;
/** Os que cabem lado a lado num telemóvel, e quantos carros cada barra tem de ter para dizer alguma coisa. */
const ANOS = 7, MINIMO_POR_BARRA = 3;

/** Primeiro os que a pessoa consultou, do mais recente para o mais antigo. O resto são os que têm mais anúncios. */
export function escolherModelos(catalogo: MarcaCatalogo[], consultas: Consulta[]): Modelo[] {
  const todos = catalogo.flatMap((m) => m.modelos.map((x) => ({ marca: m.marca, modelo: x.modelo, anuncios: x.anuncios, parte: x.parte })));
  const existe = new Set(todos.map(idDe));
  const seus = semRepetir(consultas.flatMap(carrosDe)).filter((m) => existe.has(idDe(m))).slice(0, CONSULTADOS);
  return semRepetir([...seus, ...todos.filter((m) => !m.parte).sort((a, b) => b.anuncios - a.anuncios)]).slice(0, NO_ECRA);
}

/** O carro com que o painel abre: o último consultado, com o ano, ou o que tem mais anúncios. */
export function primeiroCarro(catalogo: MarcaCatalogo[], consultas: Consulta[]): Valores {
  const ultimo = consultas.flatMap(carrosDe).find((c) => modelosDe(catalogo, c.marca).some((m) => m.modelo === c.modelo)) ?? escolherModelos(catalogo, [])[0];
  return ultimo ? preencherCom({ marca: ultimo.marca, modelo: ultimo.modelo, ano: ultimo.ano }, catalogo) : VAZIO;
}

/** Como nos formulários, mas o ano mantém-se ao trocar de carro e a versão começa em "todas". */
export function escolherCarro(v: Valores, id: string, valor: string, catalogo: MarcaCatalogo[]): Valores {
  const novo = id === "marca" ? { ...comecarPelo({ marca: valor }, catalogo), marca: valor, ano: v.ano } : aplicarEscolha(v, id, valor, catalogo);
  return novo.modelo || !novo.grupo ? novo : { ...novo, modelo: modelosDe(catalogo, novo.marca).find((m) => !m.parte && nomeGrupo(m) === novo.grupo)?.modelo ?? "" };
}

/** O ano escolhido está sempre na lista, mesmo que este carro não tenha nenhum desse ano. */
export function montarAnos(ano: string, anos: PontoAno[], semModelo: boolean): CampoEscolha {
  const lista = anos.map((p) => ({ valor: String(p.ano), rotulo: `${p.ano} · ${plural(p.anuncios, "anúncio", "anúncios")}` }));
  if (ano && !lista.some((o) => o.valor === ano)) lista.push({ valor: ano, rotulo: anos.length ? `${ano} · sem anúncios` : ano });
  return { id: "ano", rotulo: "Ano", valor: ano, desativado: semModelo, opcoes: [{ valor: "", rotulo: "Todos os anos" }, ...lista.sort((a, b) => Number(b.valor) - Number(a.valor))] };
}

/** Os anos à volta do escolhido ou, sem ele, os mais recentes. */
function anosNoGrafico(porAno: PontoAno[], ano?: number | null) {
  const anos = porAno.filter((p) => p.anuncios >= MINIMO_POR_BARRA || p.ano === ano), i = anos.findIndex((p) => p.ano === ano);
  const fim = i < 0 ? anos.length : Math.min(anos.length, Math.max(ANOS, i + Math.ceil(ANOS / 2)));
  return { anos: anos.slice(Math.max(0, fim - ANOS), fim), destaque: i < 0 ? undefined : String(ano) };
}

export function montarModelo(m: Modelo, { resumo: r, meta }: Mercado, e: Evolucao): VistaModelo {
  const { anos, destaque } = anosNoGrafico(e.porAno, m.ano), km = e.porKm.filter((p) => p.anuncios >= MINIMO_POR_BARRA);
  return {
    nome: m.ano ? `${nomeModelo(m)} de ${m.ano}` : nomeModelo(m),
    dados: [
      { id: "preco", rotulo: "Preço do meio", valor: r.mediana === null ? "Sem dados" : formatarEuros(r.mediana), detalhe: "Metade custa menos, metade custa mais" },
      { id: "faixa", rotulo: "Preços mais comuns", valor: textoFaixa(r), detalhe: "Metade dos carros está aqui" },
      { id: "venda", rotulo: "À venda", valor: formatarNumero(r.anuncios), detalhe: r.baixaram ? `${plural(r.baixaram, "baixou", "baixaram")} de preço` : m.ano ? `Anúncios de ${m.ano}` : "Anúncios de todos os anos" },
    ],
    // Uma só barra não compara nada.
    anos: anos.length < 2 ? null : { titulo: "Preço por ano", legenda: destaque ? `Preço do meio de cada ano. A barra mais escura é a de ${destaque}.` : "Preço do meio dos anos mais recentes.", barras: montarBarras(pontosAno(anos), destaque) },
    km: km.length < 2 ? null : { titulo: "Preço por quilómetros", legenda: m.ano ? `Preço do meio, só com carros de ${m.ano}.` : "Preço do meio, com carros de todos os anos.", barras: montarBarras(pontosKm(km)) },
    aviso: r.anuncios === 0 ? `Não há carros destes à venda${m.ano ? ` de ${m.ano}. Escolha outro ano` : ""}.` : meta.qualidade === "suficiente" ? null : "Há poucos carros destes à venda. Os preços são só uma indicação.",
  };
}

const COMUM = { staleTime: 5 * 60_000, retry: false, meta: { discreto: true } };

/** Os modelos a mostrar e a ligação de cada um para o formulário já preenchido. */
function useModelos() {
  const { conta } = useConta();
  const consultas = useQuery(pedidoConsultas(conta?.id));
  const catalogo = useQuery({ ...COMUM, queryKey: ["catalogo"], queryFn: ({ signal }) => obterCatalogo(signal), enabled: conta !== null });
  // Espera pelas consultas, para não mostrar um modelo e trocá-lo logo a seguir.
  const pronto = catalogo.data && !consultas.isPending;
  return {
    catalogo,
    modelos: pronto ? escolherModelos(catalogo.data, consultas.data ?? []) : [],
    primeiro: pronto ? primeiroCarro(catalogo.data, consultas.data ?? []) : VAZIO,
    href: (operacao: Operacao, v: Pick<Valores, "marca" | "grupo" | "modelo" | "ano">) => {
      const versao = modelosDe(catalogo.data ?? [], v.marca).some((m) => m.parte && m.modelo === v.modelo);
      return comCarro(caminhoDe(operacao, perfilDe(conta)), { marca: v.marca, modelo: versao ? v.modelo : v.grupo, ano: v.ano });
    },
  };
}

/** Para começar com um clique quando ainda não há consultas. Quem escolhe "Vou vender" segue para a venda desse carro. */
export function useSugestoes() {
  const { catalogo, modelos, href } = useModelos();
  const operacao = usePainelStore((s) => s.operacao);
  return { operacao, sugestoes: modelos.slice(0, SUGESTOES).map((m) => ({ id: idDe(m), nome: nomeModelo(m), href: href(operacao, preencherCom(m, catalogo.data ?? [])) })) };
}

/** O mercado no painel: um carro de cada vez, a começar pelo último que a pessoa consultou. */
export function usePanorama() {
  const { catalogo: pedido, modelos, primeiro, href } = useModelos();
  const catalogo = pedido.data ?? [];
  const { loja, escrito, setEscrito, limpar } = useFormulario(VAZIO, SEM_ERROS);
  // Ao sair do painel, volta ao último consultado.
  useEffect(() => limpar, [limpar]);
  const v = escrito === VAZIO ? primeiro : escrito;
  useAcoes(loja, { alterar: (id, valor) => setEscrito(escolherCarro(v, id, valor, catalogo)) });

  const atual: Modelo | null = v.modelo ? { marca: v.marca, modelo: v.modelo, ano: v.ano ? Number(v.ano) : null } : null;
  const mercado = useQuery({
    ...COMUM, queryKey: ["panorama", atual], enabled: atual !== null, placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const [m, e] = await Promise.all([obterMercado(atual!, signal), obterEvolucao(atual!, signal)]);
      return { id: idDe(atual!), anos: e.porAno, vista: montarModelo(atual!, m, e), recolha: m.meta.ultimaRecolha };
    },
  });
  const { tabela, mudarPagina } = useVeiculos(atual, { retry: false, meta: COMUM.meta });
  const dados = atual ? mercado.data : undefined;
  return {
    loja, /** Já se sabe que carros mostrar. */ pronto: modelos.length > 0,
    campos: [...montarEscolhas(v, catalogo, SEM_ERROS), montarAnos(v.ano, dados?.id === (atual && idDe(atual)) ? dados?.anos ?? [] : [], !atual)],
    atalhos: modelos.map((m) => ({ valor: idDe(m), rotulo: nomeModelo(m) })), atalho: atual ? idDe(atual) : "",
    usarAtalho: (id: string) => { const m = modelos.find((x) => idDe(x) === id); if (m) setEscrito({ ...preencherCom(m, catalogo), ano: v.ano }); },
    /** Falta escolher o modelo. */ incompleto: escrito !== VAZIO && !atual,
    vista: dados?.vista ?? null, /** Já se escolheu outro carro e ainda se vê o anterior. */ aAtualizar: mercado.isPlaceholderData,
    tabela, mudarPagina,
    recolha: dados?.recolha ? `Dados de ${formatarData(dados.recolha)}` : null,
    comprar: atual ? href("comprar", v) : "", vender: atual ? href("vender", v) : "",
    /** Ainda não há carros recolhidos. */ vazio: pedido.data?.length === 0,
    erro: (pedido.error ?? mercado.error)?.message ?? null, repetir: () => { void (pedido.error ? pedido : mercado).refetch(); },
  };
}
