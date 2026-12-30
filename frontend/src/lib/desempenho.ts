import type { Desempenho, Margem, VistaDesempenho } from "@/types/desempenho.types";
import type { EstadoNoQuadro } from "@/types/processo.types";
import type { VistaMostrador } from "@/types/ecra.types";
import { montarBarras, montarLinha } from "./escalas";
import { formatarDiaMes, formatarEuros, formatarNumero, iniciaisDe, plural } from "./formatar";
import { ESTADOS, estadoDe, MOTIVOS } from "./processos";

/** 45 -> "45 min", 200 -> "3 h 20 min", 3000 -> "2 dias". */
export function textoDuracao(minutos: number): string {
  if (minutos < 60) return `${Math.max(1, minutos)} min`;
  if (minutos >= 2880) return plural(Math.round(minutos / 1440), "dia", "dias");
  return [`${Math.floor(minutos / 60)} h`, minutos % 60 && `${minutos % 60} min`].filter(Boolean).join(" ");
}
const mostrador = (parte: number | null, marcas: VistaMostrador["marcas"]): VistaMostrador => ({ graus: Math.round((parte ?? 0) * 180 - 90), acesas: parte === null ? 0 : Math.min(3, Math.floor(parte * 3) + 1), marcas });
/** De 0 a 100%, a direito. */
export const mostradorTaxa = (taxa: number | null) => mostrador(taxa === null ? null : taxa / 100, [{ graus: -78, texto: "0" }, { graus: 74, texto: "100" }]);
const HORA = 60, DIA = 1440, SEMANA = 7 * DIA;
/** Um terço para a primeira hora, outro até um dia e o último até uma semana: a direito, uma hora e dez minutos pareciam iguais. */
export function mostradorResposta(minutos: number | null) {
  const parte = minutos === null ? null : minutos <= HORA ? minutos / HORA / 3 : minutos <= DIA ? (1 + (minutos - HORA) / (DIA - HORA)) / 3 : Math.min(1, (2 + (minutos - DIA) / (SEMANA - DIA)) / 3);
  return mostrador(parte, [{ graus: -34, texto: "1 h" }, { graus: 36, texto: "1 dia" }]);
}
const mes = new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" });
const nomeDoPonto = (inicio: string, passo: Desempenho["passo"]) => (passo === "mes" ? mes.format(new Date(`${inicio}T00:00:00Z`)) : passo === "semana" ? `Semana de ${formatarDiaMes(inicio)}` : formatarDiaMes(inicio));
const deFora = (m: Margem) => (m.foraDasContas ? `${plural(m.foraDasContas, "negócio", "negócios")} sem dados para a conta` : m.negocios ? `Em ${plural(m.negocios, "negócio", "negócios")}` : "Sem negócios");
const ORDEM = Object.keys(ESTADOS) as EstadoNoQuadro[];

export function montarDesempenho({ totais: t, passo, serie, pessoas, estados, motivos }: Desempenho): VistaDesempenho {
  const taxa = (v: number | null) => (v === null ? "Sem dados" : `${v}%`), margem = (m: Margem) => (m.negocios ? formatarEuros(m.total) : "Sem dados"), carros = (n: number) => plural(n, "veículo", "veículos");
  const porOrdem = [...estados].sort((a, b) => ORDEM.indexOf(a.estado) - ORDEM.indexOf(b.estado)), total = estados.reduce((n, e) => n + e.total, 0);
  return {
    mostradores: { taxa: mostradorTaxa(t.taxa), resposta: mostradorResposta(t.resposta) },
    gerais: [
      { id: "consultas", rotulo: "Consultas", valor: formatarNumero(t.consultas), detalhe: "Sem contar comparações" },
      { id: "feitos", rotulo: "Negócios feitos", valor: formatarNumero(t.feitos), detalhe: plural(t.perdidos, "perdido", "perdidos") },
      { id: "taxa", rotulo: "Taxa de sucesso", valor: taxa(t.taxa), detalhe: "Feitos em cada 100 concluídos" },
      { id: "resposta", rotulo: "Resposta do gerente", valor: t.resposta === null ? "Sem dados" : textoDuracao(t.resposta), detalhe: "Tempo mediano" },
    ],
    negocios: [
      { id: "compras", rotulo: "Compras", valor: formatarEuros(t.compras.valor), detalhe: carros(t.compras.numero) },
      { id: "vendas", rotulo: "Vendas", valor: formatarEuros(t.vendas.valor), detalhe: carros(t.vendas.numero) },
      { id: "margem", rotulo: "Lucro nas vendas", valor: margem(t.margemVendas), detalhe: deFora(t.margemVendas) },
      { id: "prevista", rotulo: "Lucro previsto nas compras", valor: margem(t.margemPrevista), detalhe: deFora(t.margemPrevista) },
    ],
    avaliacoes: [
      { id: "pedidas", rotulo: "Pedidas", valor: formatarNumero(t.pedidas) },
      { id: "aprovadas", rotulo: "Aprovadas", valor: formatarNumero(t.aprovadas), ...(t.corrigidas && { detalhe: `${formatarNumero(t.corrigidas)} com valores corrigidos` }) },
      { id: "alteracoes", rotulo: "Alterações pedidas", valor: formatarNumero(t.alteracoes) },
      { id: "recusadas", rotulo: "Recusadas", valor: formatarNumero(t.recusadas) },
    ],
    linha: montarLinha(serie.map((s) => ({ id: s.inicio, rotulo: nomeDoPonto(s.inicio, passo), valor: s.consultas, detalhe: plural(s.feitos, "negócio feito", "negócios feitos") })), { formatar: formatarNumero, inteiros: true }),
    estados: montarBarras(porOrdem.map((e) => ({ id: `${e.estado}-${e.passo ?? ""}`, rotulo: e.estado === "consulta" ? "Só consulta" : estadoDe(e.estado, e.passo).nome, valor: e.total, tom: ESTADOS[e.estado].tom, detalhe: plural(e.total, "consulta", "consultas") })), undefined, total, formatarNumero).map((b, i) => ({ ...b, parte: `${Math.round((100 * porOrdem[i].total) / total)}%` })),
    motivos: montarBarras(motivos.map((m) => ({ id: m.motivo, rotulo: MOTIVOS[m.motivo], valor: m.total, detalhe: plural(m.total, "negócio perdido", "negócios perdidos") })), undefined, undefined, formatarNumero),
    vendedores: pessoas.length > 1 && t.feitos ? montarBarras(pessoas.filter((p) => p.feitos).map((p) => ({ id: p.id, rotulo: p.nome, valor: p.feitos, detalhe: `${plural(p.feitos, "negócio feito", "negócios feitos")}, ${plural(p.perdidos, "perdido", "perdidos")}` })), undefined, undefined, formatarNumero) : [],
    semAvaliacoes: !(t.pedidas || t.aprovadas || t.alteracoes || t.recusadas),
    pessoas: pessoas.map((p) => ({ id: p.id, nome: p.nome, iniciais: iniciaisDe(p.nome), dados: [
      { rotulo: "Consultas", valor: formatarNumero(p.consultas) }, { rotulo: "Feitos", valor: formatarNumero(p.feitos) }, { rotulo: "Perdidos", valor: formatarNumero(p.perdidos) },
      { rotulo: "Sucesso", valor: p.taxa === null ? "–" : `${p.taxa}%` }, { rotulo: "Lucro nas vendas", valor: formatarEuros(p.margemVendas) },
    ] })),
    nota: t.margemPrevista.negocios || t.margemVendas.negocios ? "O lucro das vendas usa o preço final, o que se pagou e as despesas de cada consulta. O das compras é uma previsão: conta com a venda ao preço de mercado do dia da consulta, com 5% para negociar." : null,
  };
}
