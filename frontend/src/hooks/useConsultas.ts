"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { capitalizar, comAno, formatarEuros, formatarNumero, formatarQuando, formatarValor, nomeModelo, plural, soModelo, textoKm, textoPrecos } from "@/lib/formatar";
import { NOMES_FERRAMENTA } from "@/lib/ferramentas";
import { caminhoDe } from "@/lib/percurso";
import { POR_PAGINA, type PorPagina } from "@/lib/paginas";
import { lerFiltros } from "@/lib/filtros";
import { pode } from "@/lib/permissoes";
import { MEUS_PEDIDOS } from "@/lib/solicitacoes";
import { obterConsultas, obterResumo, type PedidoLista } from "@/services/consulta.service";
import { reporConsultas } from "@/stores/painel.store";
import type { Consulta, ConsultaAnuncio, ConsultaAvaliacao, ConsultaCancelada, ConsultaCalculadora, ConsultaComparacao, EstadoConsulta, FiltrosAvancados, ResumoConsultas, TipoConsulta, VistaConsulta } from "@/types/consulta.types";
import type { NumeroPainel, Opcao, Tom, VistaNumeros } from "@/types/ecra.types";
import { estadoDe } from "@/lib/processos";
import { TONS } from "@/lib/tons";
import { useConta } from "./useConta";
import { chaveConsultas, COMUM_CONSULTAS, pedidoResumo } from "./useConsultaGuardada";
import { usePaginacao, useRecuarPagina } from "./usePaginacao";

const TIPOS = Object.keys(NOMES_FERRAMENTA) as TipoConsulta[];
const tipoDe = (c: Consulta): TipoConsulta => (c.tipo === "avaliacao" ? c.entrada.operacao : c.tipo === "comparacao" ? "comparar" : c.tipo);

const juntar = (partes: string[]) => new Intl.ListFormat("pt-PT").format(partes);

type DeCarro = ConsultaAvaliacao | ConsultaCalculadora | ConsultaAnuncio;
/** O preço de que a pessoa partiu, dito como no formulário. */
function precoDe({ tipo, entrada: e, contas }: DeCarro): string | null {
  if (contas) return contas.preco ? `${contas.operacao === "vender" ? "Pagou" : "Preço pedido:"} ${formatarValor(contas.preco)}` : null;
  if (e.precoMin || e.precoMax) return `${e.operacao === "comprar" ? "Orçamento:" : "Pretende"} ${textoPrecos(e.precoMin, e.precoMax)}`;
  if (tipo === "anuncio") return e.preco ? `Preço do anúncio: ${formatarValor(e.preco)}` : null;
  return e.preco ? `${e.operacao === "comprar" ? "Preço pedido:" : "Tinha em mente"} ${formatarValor(e.preco)}` : null;
}

function montarDaComparacao(c: ConsultaComparacao) {
  const precos = c.resultados.map((r) => r.mediana), conhecidos = precos.filter((p) => p !== null);
  return {
    carro: juntar(c.modelos.map((m) => comAno(nomeModelo(m), m))),
    detalhe: c.modelos.map((m, i) => `${[comAno(soModelo(m), m), m.km ? `cerca de ${textoKm(m)}` : textoKm(m), m.combustivel && capitalizar(m.combustivel)].filter(Boolean).join(", ")}: ${precos[i] == null ? "sem veículos" : formatarEuros(precos[i])}`).join(" · "),
    rotulo: "Preço mais baixo", valor: conhecidos.length ? formatarEuros(Math.min(...conhecidos)) : "Sem veículos suficientes",
    veredicto: null, href: `/comparar?passo=resultado&consulta=${c.id}`,
  };
}

function montarDoCarro(c: DeCarro) {
  const { entrada: e, contas } = c;
  const doLucro = contas && c.valor !== null ? { rotulo: contas.operacao === "comprar" ? "Preço máximo a pagar" : "Preço a anunciar", valor: c.valor > 0 ? formatarEuros(c.valor) : "Não é possível" } : null;
  const negocio = c.tipo === "calculadora" && c.contas && `${c.contas.operacao === "comprar" ? "Para comprar" : "Para vender"}, como ${c.contas.perfil === "lojista" ? "profissional" : "particular"}`;
  return {
    carro: comAno(nomeModelo(e), e),
    detalhe: [textoKm(e), e.combustivel && capitalizar(e.combustivel), e.caixa && capitalizar(e.caixa), negocio, precoDe(c)].filter(Boolean).join(" · "),
    ...(doLucro ?? { rotulo: "Preço de mercado", valor: c.mercado === null ? "Sem veículos suficientes" : formatarEuros(c.mercado) }),
    veredicto: c.veredicto && { tom: TONS[c.veredicto.codigo], mensagem: c.veredicto.mensagem },
    href: c.tipo === "anuncio" ? `/comparar?ver=anuncio&passo=resultado&consulta=${c.id}` : c.tipo === "calculadora" ? `/avancado?passo=contas&consulta=${c.id}` : `${caminhoDe(e.operacao, contas ? "lojista" : "particular")}?passo=resultado&consulta=${c.id}`,
  };
}

export function montarConsulta(c: Consulta, agora: Date): VistaConsulta {
  const tipo = tipoDe(c), vista = c.tipo === "comparacao" ? montarDaComparacao(c) : montarDoCarro(c);
  return { id: c.id, tipo, nome: NOMES_FERRAMENTA[tipo].nome, numero: c.numero, titulo: c.nome ?? vista.carro, quando: formatarQuando(c.feitaEm, agora), partilhada: c.partilhadaEm !== null, estado: c.simula ? { nome: "Simulação", tom: null } : c.estado ? estadoDe(c.estado, c.passo) : null, ...vista,
    // Com um nome próprio, o carro passa para a linha de baixo.
    ...(c.nome && { detalhe: `${vista.carro} · ${vista.detalhe}` }) };
}
export function montarCancelada(c: ConsultaCancelada, agora: Date) {
  const tipo: TipoConsulta = c.tipo === "avaliacao" ? c.operacao ?? "comprar" : c.tipo === "comparacao" ? "comparar" : c.tipo;
  const carro = juntar(c.carros.map((m) => comAno(nomeModelo(m), m)));
  return { id: c.id, tipo, nome: NOMES_FERRAMENTA[tipo].nome, numero: c.numero, titulo: c.nome ?? carro, carro: c.nome ? carro : null, detalhe: `Feita: ${formatarQuando(c.feitaEm, agora)}. Cancelada: ${formatarQuando(c.canceladaEm, agora)}.` };
}

const contar = ({ tipos }: ResumoConsultas) => TIPOS.flatMap((tipo) => { const n = tipos.find((t) => t.tipo === tipo)?.total ?? 0; return n ? [{ tipo, ...NOMES_FERRAMENTA[tipo], n }] : []; });

const CONSULTAS = "/painel/consultas";
const ESTADOS: Record<EstadoConsulta, string> = {
  boas: "Boas respostas", medias: "Respostas médias", mas: "Más respostas", "sem-avaliacao": "Sem avaliação", partilhadas: "Partilhadas", "por-partilhar": "Não partilhadas", semana: "Últimos 7 dias",
};
const LISTA_ESTADOS = Object.keys(ESTADOS) as EstadoConsulta[];
const RESPOSTAS: { id: EstadoConsulta; tom: Tom | null; detalhe: string }[] = [
  { id: "boas", tom: "bom", detalhe: "Bom preço, abaixo do mercado, compensa ou adequado ao mercado" }, { id: "medias", tom: "atencao", detalhe: "Preço normal ou dentro do mercado, só se baixar, ou apertado" },
  { id: "mas", tom: "mau", detalhe: "Caro, acima do mercado ou difícil de vender" }, { id: "sem-avaliacao", tom: null, detalhe: "Só viu preços ou comparou" },
];

/** Os números do topo do painel. Só contam o que está guardado. */
export function montarNumeros(r: ResumoConsultas): VistaNumeros {
  const quantas = (e: EstadoConsulta) => r.tipos.reduce((n, t) => n + t[e], 0);
  const numero = (id: EstadoConsulta, detalhe: string): NumeroPainel => ({ id, rotulo: ESTADOS[id], valor: formatarNumero(quantas(id)), detalhe, href: quantas(id) ? `${CONSULTAS}?ver=${id}` : null });
  return {
    gerais: [
      { id: "total", rotulo: "Consultas guardadas", valor: formatarNumero(r.total), detalhe: juntar(contar(r).map((t) => plural(t.n, t.um, t.varios))), href: CONSULTAS },
      numero("semana", quantas("semana") === 1 ? "consulta feita" : "consultas feitas"),
      numero("partilhadas", "com um link criado"),
      numero("por-partilhar", "só as vê na sua conta"),
    ],
    respostas: RESPOSTAS.map(({ id, tom, detalhe }) => ({ ...numero(id, detalhe), tom })),
  };
}

/** Os números do painel. Sem consultas, não há nada para contar. */
export function useNumeros(): VistaNumeros | null {
  const { data } = useQuery(pedidoResumo(useConta().conta?.id));
  return data?.total ? montarNumeros(data) : null;
}

const pedidoLista = (contaId: string | undefined, p: PedidoLista) => ({
  ...COMUM_CONSULTAS, queryKey: [...chaveConsultas(contaId), "lista", p], queryFn: ({ signal }: { signal: AbortSignal }) => obterConsultas(p, signal), enabled: contaId !== undefined, placeholderData: keepPreviousData,
});

/** O que se escolheu ver. Vai no endereço: ao voltar de uma consulta, a lista está como se deixou. */
interface Escolha { ver: EstadoConsulta | "todas"; avancados: FiltrosAvancados; pagina: number }
/** Troca o que se vê sem deixar rasto no botão de voltar. */
function irPara({ ver, avancados, pagina }: Escolha) {
  const p = new URLSearchParams({ ...(ver !== "todas" && { ver }), ...Object.fromEntries(Object.entries(avancados).map(([c, v]) => [c, String(v)])), ...(pagina > 1 && { pagina: String(pagina) }) }).toString();
  window.history.replaceState(null, "", p ? `${CONSULTAS}?${p}` : CONSULTAS);
}
/** O endereço pode ter sido escrito à mão: o que não se conhece é como se não estivesse lá. */
function lerEscolha(p: URLSearchParams): Escolha {
  const pagina = Number(p.get("pagina"));
  return { ver: LISTA_ESTADOS.find((e) => e === p.get("ver")) ?? "todas", avancados: lerFiltros(p), pagina: Number.isInteger(pagina) && pagina > 0 && pagina <= 100_000 ? pagina : 1 };
}

/** O separador fica no endereço, para as notificações e os emails abrirem os pedidos. */
export type SeparadorPagina = "consultas" | "pedidos";
const SEPARADORES: Opcao<SeparadorPagina>[] = [{ valor: "consultas", rotulo: "Consultas" }, { valor: "pedidos", rotulo: "Os meus pedidos" }];
/** Uma consulta pode dar um pedido a stands. Só os particulares os fazem: os outros não veem separadores. */
export function useSeparadorPagina() {
  const { conta } = useConta(), aba = useSearchParams().get("aba"), comPedidos = pode(conta, "solicitacoes:fazer");
  return { separador: comPedidos && aba === "pedidos" ? "pedidos" as const : "consultas" as const, separadores: comPedidos ? SEPARADORES : null, mudar: (s: SeparadorPagina) => window.history.replaceState(null, "", s === "pedidos" ? MEUS_PEDIDOS : CONSULTAS) };
}

/** As últimas consultas, para o painel. */
export function useRecentes(quantas: number) {
  const { data, dataUpdatedAt, isPending, error, refetch } = useQuery(pedidoLista(useConta().conta?.id, { pagina: 1, porPagina: POR_PAGINA[0] }));
  const consultas = data?.itens.slice(0, quantas) ?? [], agora = new Date(dataUpdatedAt);
  return { consultas, linhas: consultas.map((c) => montarConsulta(c, agora)), total: data?.total ?? 0, aCarregar: isPending, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); } };
}

/** O histórico de quem tem sessão, uma página de cada vez. */
export function useConsultas() {
  const contaId = useConta().conta?.id, pedido = lerEscolha(useSearchParams()), { porPagina, mudarPorPagina } = usePaginacao("consultas");
  const { data: resumo } = useQuery(pedidoResumo(contaId));
  // Ao sair da página, fecham-se as janelas e os avisos.
  useEffect(() => reporConsultas, []);

  const { ver: estado, pagina, avancados } = pedido, comFiltros = Object.keys(avancados).length > 0;
  const { data, dataUpdatedAt, error, refetch, isPlaceholderData } = useQuery(pedidoLista(contaId, { ...(estado !== "todas" && { ver: estado }), ...avancados, pagina, porPagina }));
  // Com filtros avançados, os números dos botões são só das que os cumprem.
  const { data: filtrado } = useQuery({ ...COMUM_CONSULTAS, queryKey: [...chaveConsultas(contaId), "resumo", avancados], queryFn: ({ signal }) => obterResumo(avancados, signal), enabled: contaId !== undefined && comFiltros, placeholderData: keepPreviousData });
  const contado = comFiltros ? filtrado : resumo;

  const somar = (r: ResumoConsultas | undefined, e: EstadoConsulta | "total") => (r?.tipos ?? []).reduce((n, t) => n + t[e], 0), todas = somar(resumo, "total");
  const comNumero = (rotulo: string, e: EstadoConsulta | "total") => (contado ? `${rotulo} (${formatarNumero(somar(contado, e))})` : rotulo);
  // Só aparecem as escolhas que mudam a lista, e sempre a que está feita.
  const comEstado = LISTA_ESTADOS.map((e) => ({ e, n: somar(resumo, e) })).filter(({ e, n }) => resumo && (e === estado || (n > 0 && n < todas)));
  const estados: Opcao<EstadoConsulta | "todas">[] = comEstado.length ? [{ valor: "todas", rotulo: comNumero("Todas", "total") }, ...comEstado.map(({ e }) => ({ valor: e, rotulo: comNumero(ESTADOS[e], e) }))] : [];
  const mudarPagina = (p: number) => irPara({ ver: estado, avancados, pagina: p }), agora = new Date(dataUpdatedAt), consultas = data?.itens ?? [];
  useRecuarPagina(pagina, isPlaceholderData ? undefined : data?.paginas, mudarPagina);
  return {
    consultas, linhas: consultas.map((c) => montarConsulta(c, agora)),
    /** Todas as ativas, sem contar com os filtros. */ total: resumo?.total ?? data?.total ?? 0,
    avancados, filtrarPor: (novos: FiltrosAvancados) => irPara({ ver: estado, avancados: novos, pagina: 1 }),
    estados, estado, verEstado: (ver: EstadoConsulta | "todas") => irPara({ ver, avancados, pagina: 1 }), tirarFiltros: () => irPara({ ver: "todas", avancados: {}, pagina: 1 }),
    paginacao: { pagina, paginas: data?.paginas ?? 1, total: data?.total ?? 0, porPagina, mudarPagina, mudarPorPagina: (n: PorPagina) => { mudarPorPagina(n); mudarPagina(1); } },
    /** Já se pediu outra página e ainda se vê a anterior. */ aMudar: isPlaceholderData,
    aCarregar: !data && !error, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
  };
}
