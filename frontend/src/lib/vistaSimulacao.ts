import { formatarContas, formatarEuros } from "@/lib/formatar";
import type { Tom, VistaResposta } from "@/types/ecra.types";
import type { CodigoVeredicto, Simulacao } from "@/types/simulacao.types";

export const TONS: Record<CodigoVeredicto, Tom> = {
  compensa: "bom", "cabe-no-mercado": "bom", "so-se-baixar": "atencao", apertado: "atencao", "acima-do-limite": "mau", dificil: "mau",
};

/** A API fala em mediana. No site, é sempre "preço de mercado". */
const semMediana = (t: string) => t.replace("Mediana anunciada", "Preço de mercado").replace("pela mediana", "ao preço de mercado");

const percentagem = (n: number) => `${String(n).replace(".", ",")}%`;

export function montarResposta(s: Simulacao): VistaResposta {
  const contas = formatarContas(s.contas.map((c) => c.valor));
  return {
    rotulo: s.rotulo,
    valor: s.valor > 0 ? formatarEuros(s.valor) : "Não é possível",
    veredicto: s.veredicto && { tom: TONS[s.veredicto.codigo], mensagem: s.veredicto.mensagem },
    ganho: s.ganho && { rotulo: s.ganho.valor < 0 && s.ganho.rotulo.startsWith("Lucro") ? semMediana(s.ganho.rotulo).replace("Lucro", "Prejuízo") : semMediana(s.ganho.rotulo), valor: formatarEuros(s.ganho.rotulo.startsWith("Lucro") ? Math.abs(s.ganho.valor) : s.ganho.valor) },
    stand: s.vendaAStand && `${formatarEuros(s.vendaAStand.de)} a ${formatarEuros(s.vendaAStand.ate)}`,
    lucro: s.lucro && s.lucro.valor > 0 ? `Lucro de ${formatarEuros(s.lucro.valor)}: ${percentagem(s.lucro.doCusto)} do custo, ou ${percentagem(s.lucro.daVenda)} do preço de venda.` : null,
    contas: s.contas.map((c, i) => ({ rotulo: semMediana(c.rotulo), valor: contas[i], resultado: c.tipo === "resultado" })),
    avisos: s.avisos,
  };
}
