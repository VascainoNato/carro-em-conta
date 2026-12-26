"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { capitalizar, formatarEuros, formatarKm, formatarNumero, formatarQuando, formatarValor, nomeModelo, plural } from "@/lib/formatar";
import { caminhoDe } from "@/lib/percurso";
import { apagarConsulta, apagarConsultas } from "@/services/consulta.service";
import { filtrarConsultas, perguntarApagar, reporConsultas, usePainelStore, verTodas } from "@/stores/painel.store";
import type { Consulta, ConsultaAvaliacao, ConsultaCalculadora, ConsultaComparacao, EstadoConsulta, FiltroConsultas, TipoConsulta, VistaConsulta } from "@/types/consulta.types";
import type { NumeroPainel, Opcao, Tom, VistaNumeros } from "@/types/ecra.types";
import type { Filtro } from "@/types/mercado.types";
import { TONS as TONS_PRECO } from "@/lib/vistaAvaliacao";
import { useConta } from "./useConta";
import { chaveConsultas, pedidoConsultas } from "./useConsultaGuardada";
import { TONS as TONS_CONTAS } from "@/lib/vistaSimulacao";

const TONS = { ...TONS_CONTAS, ...TONS_PRECO };
/** O tempo de a linha sair da lista (ver "consulta" em globals.css). */
const SAIDA = 250;

const NOMES: Record<TipoConsulta, { nome: string; um: string; varios: string }> = {
  comprar: { nome: "Compra", um: "compra", varios: "compras" }, vender: { nome: "Venda", um: "venda", varios: "vendas" },
  comparar: { nome: "Comparação", um: "comparação", varios: "comparações" }, calculadora: { nome: "Calculadora", um: "cálculo", varios: "cálculos" },
};
const TIPOS = Object.keys(NOMES) as TipoConsulta[];
export const tipoDe = (c: Consulta): TipoConsulta => (c.tipo === "avaliacao" ? c.entrada.operacao : c.tipo === "comparacao" ? "comparar" : "calculadora");
/** Os carros de uma consulta: um, ou os que se compararam. */
export const carrosDe = (c: Consulta): Filtro[] => (c.tipo === "comparacao" ? c.modelos : [c.entrada]);

const juntar = (partes: string[]) => new Intl.ListFormat("pt-PT").format(partes);
const comAno = (nome: string, ano?: number | null) => (ano ? `${nome} de ${ano}` : nome);

/** O preço de que a pessoa partiu, dito como no formulário. */
function precoDe({ entrada: e, contas }: ConsultaAvaliacao | ConsultaCalculadora): string | null {
  if (contas) return contas.preco ? `${contas.operacao === "vender" ? "Pagou" : "Pediam"} ${formatarValor(contas.preco)}` : null;
  return e.preco ? `${e.operacao === "comprar" ? "Pediam" : "Tinha em mente"} ${formatarValor(e.preco)}` : null;
}

function montarDaComparacao(c: ConsultaComparacao) {
  const precos = c.resultados.map((r) => r.mediana), conhecidos = precos.filter((p) => p !== null);
  return {
    carro: juntar(c.modelos.map((m) => comAno(nomeModelo(m), m.ano))),
    detalhe: c.modelos.map((m, i) => `${[comAno(capitalizar(m.modelo), m.ano), m.combustivel && capitalizar(m.combustivel)].filter(Boolean).join(", ")}: ${precos[i] == null ? "sem carros" : formatarEuros(precos[i])}`).join(" · "),
    rotulo: "Preço mais baixo", valor: conhecidos.length ? formatarEuros(Math.min(...conhecidos)) : "Sem carros suficientes",
    veredicto: null, href: `/comparar?passo=resultado&consulta=${c.id}`,
  };
}

function montarDoCarro(c: ConsultaAvaliacao | ConsultaCalculadora) {
  const { entrada: e, contas } = c;
  const doLucro = contas && c.valor !== null ? { rotulo: contas.operacao === "comprar" ? "Pode pagar até" : "Anuncie por", valor: c.valor > 0 ? formatarEuros(c.valor) : "Não é possível" } : null;
  const negocio = c.tipo === "calculadora" && c.contas && `${c.contas.operacao === "comprar" ? "Para comprar" : "Para vender"}, como ${c.contas.perfil === "lojista" ? "profissional" : "particular"}`;
  return {
    carro: comAno(nomeModelo(e), e.ano),
    detalhe: [formatarKm(e.km), e.combustivel && capitalizar(e.combustivel), e.caixa && capitalizar(e.caixa), negocio, precoDe(c)].filter(Boolean).join(" · "),
    ...(doLucro ?? { rotulo: "Preço do mercado", valor: c.mercado === null ? "Sem carros suficientes" : formatarEuros(c.mercado) }),
    veredicto: c.veredicto && { tom: TONS[c.veredicto.codigo], mensagem: c.veredicto.mensagem },
    href: c.tipo === "calculadora" ? `/avancado?passo=contas&consulta=${c.id}` : `${caminhoDe(e.operacao, contas ? "lojista" : "particular")}?passo=resultado&consulta=${c.id}`,
  };
}

export function montarConsulta(c: Consulta, agora: Date): VistaConsulta {
  const tipo = tipoDe(c);
  return { id: c.id, tipo, nome: NOMES[tipo].nome, quando: formatarQuando(c.feitaEm, agora), partilhada: c.partilhadaEm !== null, ...(c.tipo === "comparacao" ? montarDaComparacao(c) : montarDoCarro(c)) };
}

const contar = (lista: Consulta[]) => TIPOS.map((tipo) => ({ tipo, ...NOMES[tipo], n: lista.filter((c) => tipoDe(c) === tipo).length })).filter((t) => t.n > 0);

const CONSULTAS = "/painel/consultas";
const SEMANA = 7 * 86_400_000;
/** Null quando não havia um preço para avaliar: as comparações e as consultas em que só se quis saber o preço. */
const tomDe = (c: Consulta): Tom | null => (c.tipo !== "comparacao" && c.veredicto ? TONS[c.veredicto.codigo] : null);
const ESTADOS: Record<EstadoConsulta, { rotulo: string; serve: (c: Consulta, agora: Date) => boolean }> = {
  boas: { rotulo: "Boas respostas", serve: (c) => tomDe(c) === "bom" },
  medias: { rotulo: "Respostas médias", serve: (c) => tomDe(c) === "atencao" },
  mas: { rotulo: "Más respostas", serve: (c) => tomDe(c) === "mau" },
  "sem-avaliacao": { rotulo: "Sem avaliação", serve: (c) => tomDe(c) === null },
  partilhadas: { rotulo: "Partilhadas", serve: (c) => c.partilhadaEm !== null },
  "por-partilhar": { rotulo: "Não partilhadas", serve: (c) => c.partilhadaEm === null },
  semana: { rotulo: "Últimos 7 dias", serve: (c, agora) => agora.getTime() - Date.parse(c.feitaEm) < SEMANA },
};
const LISTA_ESTADOS = Object.keys(ESTADOS) as EstadoConsulta[];
const RESPOSTAS: { id: EstadoConsulta; tom: Tom | null; detalhe: string }[] = [
  { id: "boas", tom: "bom", detalhe: "O preço compensa ou cabe no mercado" }, { id: "medias", tom: "atencao", detalhe: "Só se baixar, ou apertado" },
  { id: "mas", tom: "mau", detalhe: "Caro, ou difícil de vender" }, { id: "sem-avaliacao", tom: null, detalhe: "Só viu preços ou comparou" },
];

/** Os números do topo do painel. Só contam o que está guardado. */
export function montarNumeros(lista: Consulta[], agora: Date): VistaNumeros {
  const quantas = (e: EstadoConsulta) => lista.filter((c) => ESTADOS[e].serve(c, agora)).length;
  const numero = (id: EstadoConsulta, detalhe: string): NumeroPainel => ({ id, rotulo: ESTADOS[id].rotulo, valor: formatarNumero(quantas(id)), detalhe, href: quantas(id) ? `${CONSULTAS}?ver=${id}` : null });
  return {
    gerais: [
      { id: "total", rotulo: "Consultas guardadas", valor: formatarNumero(lista.length), detalhe: juntar(contar(lista).map((t) => plural(t.n, t.um, t.varios))), href: CONSULTAS },
      numero("semana", quantas("semana") === 1 ? "consulta feita" : "consultas feitas"),
      numero("partilhadas", "com um link criado"),
      numero("por-partilhar", "só as vê na sua conta"),
    ],
    respostas: RESPOSTAS.map(({ id, tom, detalhe }) => ({ ...numero(id, detalhe), tom })),
  };
}

/** Os números do painel. Sem consultas, não há nada para contar. */
export function useNumeros(): VistaNumeros | null {
  const { data = [], dataUpdatedAt } = useQuery(pedidoConsultas(useConta().conta?.id));
  return data.length ? montarNumeros(data, new Date(dataUpdatedAt)) : null;
}

/** Troca o que se vê sem deixar rasto no botão de voltar. */
const ver = (estado: EstadoConsulta | "todas"): void => window.history.replaceState(null, "", estado === "todas" ? CONSULTAS : `${CONSULTAS}?ver=${estado}`);

/** O histórico de quem tem sessão. "aVista" é quantas se veem antes de pedir mais. */
export function useConsultas(aVista = 20) {
  const cliente = useQueryClient();
  const contaId = useConta().conta?.id;
  const queryKey = chaveConsultas(contaId);
  const { data = [], dataUpdatedAt, isPending, error, refetch } = useQuery(pedidoConsultas(contaId));
  const { todas, filtro: escolhido, aPerguntar } = usePainelStore();
  // Ao sair da página, a lista volta ao princípio.
  useEffect(() => reporConsultas, []);
  const mudar = (f: (antes: Consulta[]) => Consulta[]) => cliente.setQueryData<Consulta[]>(queryKey, (antes) => f(antes ?? []));

  const uma = useMutation({
    // Espera que a linha saia do ecrã, mesmo que a API responda antes.
    mutationFn: (id: string) => Promise.all([apagarConsulta(id), new Promise((r) => setTimeout(r, SAIDA))]),
    onSuccess: (_r, id) => mudar((antes) => antes.filter((c) => c.id !== id)),
    meta: { discreto: true },
  });
  const tudo = useMutation({ mutationFn: apagarConsultas, onSuccess: () => { mudar(() => []); reporConsultas(); }, meta: { discreto: true } });

  const tipos = contar(data);
  // Só há o que filtrar com mais de um tipo. Se se apagar a última do tipo escolhido, volta a mostrar tudo.
  const filtros: Opcao<FiltroConsultas>[] = tipos.length > 1 ? [{ valor: "todas", rotulo: `Todas (${data.length})` }, ...tipos.map((t) => ({ valor: t.tipo, rotulo: `${t.nome} (${t.n})` }))] : [];
  const filtro = filtros.some((f) => f.valor === escolhido) ? escolhido : "todas";
  const agora = new Date(dataUpdatedAt), pedido = useSearchParams().get("ver");
  const estado: EstadoConsulta | "todas" = LISTA_ESTADOS.find((e) => e === pedido) ?? "todas";
  const doTipo = filtro === "todas" ? data : data.filter((c) => tipoDe(c) === filtro);
  const escolher = (e: EstadoConsulta) => doTipo.filter((c) => ESTADOS[e].serve(c, agora));
  // Só aparecem as escolhas que mudam a lista, e sempre a que está feita.
  const comEstado = LISTA_ESTADOS.map((e) => ({ e, n: escolher(e).length })).filter(({ e, n }) => e === estado || (n > 0 && n < doTipo.length));
  const estados: Opcao<EstadoConsulta | "todas">[] = comEstado.length ? [{ valor: "todas", rotulo: `Todas (${doTipo.length})` }, ...comEstado.map(({ e, n }) => ({ valor: e, rotulo: `${ESTADOS[e].rotulo} (${n})` }))] : [];
  const lista = estado === "todas" ? doTipo : escolher(estado);
  return {
    linhas: (todas ? lista : lista.slice(0, aVista)).map((c) => montarConsulta(c, agora)),
    total: data.length, filtros, filtro, filtrar: filtrarConsultas,
    estados, estado, verEstado: ver, tirarFiltros: () => { filtrarConsultas("todas"); ver("todas"); },
    porVer: todas ? 0 : Math.max(0, lista.length - aVista), verTodas,
    aCarregar: isPending, erro: data.length ? null : error?.message ?? null, repetir: () => { void refetch(); },
    apagar: (id: string) => { if (!uma.isPending) uma.mutate(id); },
    aSair: uma.isPending ? uma.variables : null,
    erroApagar: uma.error || tudo.error ? "Não foi possível apagar. Tente outra vez." : null,
    limpeza: { aberta: aPerguntar, abrir: () => perguntarApagar(true), fechar: () => { perguntarApagar(false); tudo.reset(); }, confirmar: () => tudo.mutate(), aApagar: tudo.isPending },
  };
}
