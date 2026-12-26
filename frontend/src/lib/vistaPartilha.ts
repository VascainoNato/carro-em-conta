import { nomeModelo } from "@/lib/formatar";
import { montarAvaliacao, montarLojista } from "@/lib/vistaAvaliacao";
import { montarComparacao } from "@/lib/vistaComparacao";
import { montarResposta } from "@/lib/vistaSimulacao";
import type { PedidoPartilha, ResultadoPartilha, VistaPartilha } from "@/types/partilha.types";

/** O mesmo resultado que a pessoa viu, para o PDF e para a página do link. */
export function montarPartilha(p: PedidoPartilha, r: ResultadoPartilha): VistaPartilha {
  if (p.tipo === "comparacao" && r.tipo === "comparacao") {
    const vista = montarComparacao(r.modelos);
    return { tipo: "comparacao", titulo: "Comparação de carros", carro: vista.colunas.map((c) => c.nome).join(", "), vista };
  }
  if (p.tipo === "comparacao" || r.tipo === "comparacao") throw new Error("O resultado não corresponde ao pedido.");
  const { entrada, contas } = p, { avaliacao, simulacao } = r;
  if (!contas) {
    const vista = montarAvaliacao(entrada, avaliacao);
    return { tipo: "avaliacao", titulo: entrada.operacao === "vender" ? "Quanto vale este carro" : "O preço deste carro", carro: vista.carro, vista };
  }
  const base = montarLojista(entrada, avaliacao, contas, simulacao), stand = simulacao && montarResposta(simulacao).stand;
  const vista = stand ? { ...base, venda: [{ rotulo: "Vender a um stand", valor: stand, detalhe: "Estimativa por regra prática: o stand paga menos porque ainda vai revender." }] } : base;
  return { tipo: "avaliacao", titulo: "As contas do negócio", carro: vista.carro, vista };
}

/** Só o preço do mercado: sem o lucro, sem o que se pagou e sem as contas. */
export const semContas = (p: PedidoPartilha): PedidoPartilha => (p.tipo === "avaliacao" ? { ...p, contas: null } : p);

/** O texto que acompanha o link. Nunca diz valores: esses só se veem na página. */
export function textoPartilha(p: PedidoPartilha): string {
  if (p.tipo === "comparacao") return `Comparação de preços: ${p.modelos.map((m) => nomeModelo(m) + (m.ano ? ` de ${m.ano}` : "")).join(", ")}`;
  return `${p.contas ? "As contas do negócio" : "O preço de mercado"}: ${nomeModelo(p.entrada)} de ${p.entrada.ano}`;
}

/** "carroemconta-bmw-serie-3-de-2020". Só letras sem acentos, algarismos e hífenes. */
export const nomeFicheiro = (v: Pick<VistaPartilha, "carro">) =>
  `carroemconta-${v.carro.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "")}`;
