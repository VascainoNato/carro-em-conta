import type { EntradaAvaliacao } from "@/types/avaliacao.types";
import type { RelatorioViatura, ViaturaAberta } from "@/types/garagem.types";
import type { VistaPartilha } from "@/types/partilha.types";
import type { VistaIdades, VistaQuadro } from "@/types/relatorio.types";
import { posicao } from "./escalas";
import { formatarData, formatarDiaMes, formatarEuros, formatarNumero, nomeModelo } from "./formatar";
import { montarPartilha } from "./vistaPartilha";
import { eixo } from "./vistaRelatorio";

const DIA = 86_400_000, MARCAS = 6;
/** O preço de mercado do carro ao longo do tempo. Precisa de dois dias com preço. */
export function montarEvolucao(valores: ViaturaAberta["valores"]): VistaIdades | null {
  const dias = valores.flatMap((v) => (v.mercado === null ? [] : [{ dia: v.dia, quando: Date.parse(v.dia), preco: v.mercado }])), a = dias[0], b = dias.at(-1);
  if (!a || !b || a === b) return null;
  const y = eixo(dias.map((d) => d.preco), formatarEuros), x = (t: number) => posicao(t, a.quando, b.quando), diferenca = b.preco - a.preco;
  const passo = Math.max(1, Math.ceil((b.quando - a.quando) / DIA / (MARCAS - 1))), marcas = Array.from({ length: Math.floor((b.quando - a.quando) / DIA / passo) + 1 }, (_, i) => a.quando + i * passo * DIA);
  return {
    titulo: "A evolução do preço de mercado",
    legenda: `De ${formatarData(a.dia)} a ${formatarData(b.dia)}: ${diferenca ? `${diferenca > 0 ? "subiu" : "desceu"} ${formatarEuros(Math.abs(diferenca))}, de ${formatarEuros(a.preco)} para ${formatarEuros(b.preco)}` : `continua em ${formatarEuros(b.preco)}`}. Um valor por semana, com os veículos semelhantes à venda.`,
    linhas: [{ id: "mercado", nome: "Preço de mercado", pontos: dias.map((d) => ({ x: x(d.quando), y: y.onde(d.preco) })) }],
    eixoX: marcas.map((t) => ({ rotulo: formatarDiaMes(new Date(t).toISOString().slice(0, 10)), pos: x(t) })), eixoY: y.marcas,
  };
}
const montarOferta = ({ modelo, zonas }: RelatorioViatura["oferta"], marca: string): VistaQuadro => ({
  titulo: "Quantos há à venda", legenda: `Anúncios de ${nomeModelo({ marca, modelo })}, com todas as versões e anos.`, cabecas: ["Zona", "Anúncios", "Preço mediano"],
  linhas: zonas.map((o) => ({ celulas: [o.zona, formatarNumero(o.anuncios), o.mediana === null ? "Sem dados" : formatarEuros(o.mediana)] })),
});

/** O relatório de um carro da garagem: o de uma consulta, com a evolução e a oferta na zona. O nome que a pessoa deu ao carro não entra: pode ser a matrícula. */
export function montarRelatorioViatura({ viatura: v, avaliacao, oferta }: RelatorioViatura): VistaPartilha {
  const { marca, modelo, ano, anoMin, anoMax, km, combustivel, caixa } = v;
  const entrada: EntradaAvaliacao = { operacao: "vender", marca, modelo, ano, anoMin, anoMax, km, combustivel, caixa, preco: null, reparacao: 0 };
  const p = montarPartilha({ tipo: "avaliacao", entrada, contas: null }, { tipo: "avaliacao", avaliacao, simulacao: null }), evolucao = montarEvolucao(v.valores);
  if (p.tipo !== "avaliacao") return p;
  return {
    ...p, selo: "Garagem", titulo: "Relatório do veículo",
    vista: { ...p.vista, venda: [], nota: evolucao ? null : "A evolução do preço aparece a partir do segundo valor. Medimos o preço todas as semanas." },
    detalhe: { ...p.detalhe, evolucao, quadros: [montarOferta(oferta, marca), ...p.detalhe.quadros] },
  };
}
