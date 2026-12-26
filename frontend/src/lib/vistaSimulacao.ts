import { formatarContas, formatarEuros } from "@/lib/formatar";
import type { Tom, VistaResposta } from "@/types/ecra.types";
import type { CodigoVeredicto, Simulacao } from "@/types/simulacao.types";

export const TONS: Record<CodigoVeredicto, Tom> = {
  compensa: "bom", "cabe-no-mercado": "bom", "so-se-baixar": "atencao", apertado: "atencao", "acima-do-limite": "mau", dificil: "mau",
};

/** A API fala em mediana. No site, é sempre "preço do mercado". */
const semMediana = (t: string) => t.replace("Mediana anunciada", "Preço do mercado").replace("pela mediana", "ao preço do mercado");

export function montarResposta(s: Simulacao): VistaResposta {
  const contas = formatarContas(s.contas.map((c) => c.valor));
  return {
    rotulo: s.rotulo,
    valor: s.valor > 0 ? formatarEuros(s.valor) : "Não é possível",
    veredicto: s.veredicto && { tom: TONS[s.veredicto.codigo], mensagem: s.veredicto.mensagem },
    ganho: s.ganho && { rotulo: s.ganho.valor < 0 && s.ganho.rotulo.startsWith("Lucro") ? semMediana(s.ganho.rotulo).replace("Lucro", "Prejuízo") : semMediana(s.ganho.rotulo), valor: formatarEuros(s.ganho.rotulo.startsWith("Lucro") ? Math.abs(s.ganho.valor) : s.ganho.valor) },
    stand: s.vendaAStand && `${formatarEuros(s.vendaAStand.de)} a ${formatarEuros(s.vendaAStand.ate)}`,
    contas: s.contas.map((c, i) => ({ rotulo: semMediana(c.rotulo), valor: contas[i], resultado: c.tipo === "resultado" })),
    avisos: s.avisos,
  };
}
