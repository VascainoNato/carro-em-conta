import { comAno, nomeModelo } from "@/lib/formatar";
import { montarAvaliacao, montarLojista, precoMarcado } from "@/lib/vistaAvaliacao";
import { montarComparacao, nomesUnicos } from "@/lib/vistaComparacao";
import { detalharCarro, detalharComparacao } from "@/lib/vistaRelatorio";
import { montarResposta } from "@/lib/vistaSimulacao";
import type { PedidoPartilha, ResultadoPartilha, VistaPartilha } from "@/types/partilha.types";

/** O mesmo resultado que a pessoa viu, para o PDF e para a página do link. */
export function montarPartilha(p: PedidoPartilha, r: ResultadoPartilha): VistaPartilha {
  if (p.tipo === "comparacao" && r.tipo === "comparacao") {
    const vista = montarComparacao(r.modelos);
    return { tipo: "comparacao", tema: "comparar", titulo: "Comparação de veículos", carro: vista.colunas.map((c) => c.nome).join(", "), vista, detalhe: detalharComparacao(r.modelos, nomesUnicos(r.modelos)) };
  }
  if (p.tipo === "comparacao" || r.tipo === "comparacao") throw new Error("O resultado não corresponde ao pedido.");
  const { entrada, contas } = p, { avaliacao, simulacao } = r;
  const { anuncio = null } = p, tema = anuncio ? "anuncio" as const : p.ferramenta ?? contas?.operacao ?? entrada.operacao, detalhe = detalharCarro(entrada, avaliacao, contas, simulacao, precoMarcado(entrada, avaliacao, contas, simulacao, anuncio !== null), simulacao && montarResposta(simulacao).lucro);
  if (!contas) {
    const vista = montarAvaliacao(entrada, avaliacao, anuncio);
    return { tipo: "avaliacao", tema, titulo: anuncio ? "O preço deste anúncio" : entrada.operacao === "vender" ? "Quanto vale este veículo" : "O preço deste veículo", carro: vista.carro, vista, detalhe };
  }
  const base = montarLojista(entrada, avaliacao, contas, simulacao, anuncio), stand = simulacao && montarResposta(simulacao).stand;
  const vista = stand ? { ...base, venda: [{ rotulo: "Vender a um stand", valor: stand, detalhe: "Estimativa por regra prática: o stand paga menos porque ainda vai revender." }] } : base;
  return { tipo: "avaliacao", tema, titulo: "As contas do negócio", carro: vista.carro, vista, detalhe };
}

/** O intervalo de preço que a pessoa pretende só a ela diz respeito. */
export const semPretendido = <T extends { precoMin?: unknown; precoMax?: unknown }>(e: T): T => { const c = { ...e }; delete c.precoMin; delete c.precoMax; return c; };
/** Só o preço do mercado: sem o lucro, sem o que se pagou e sem as contas. */
export const semContas = (p: PedidoPartilha): PedidoPartilha => (p.tipo === "avaliacao" ? { ...p, entrada: semPretendido(p.entrada), contas: null } : p);

/** O texto que acompanha o link. Nunca diz valores: esses só se veem na página. */
export function textoPartilha(p: PedidoPartilha): string {
  if (p.tipo === "comparacao") return `Comparação de preços: ${p.modelos.map((m) => comAno(nomeModelo(m), m)).join(", ")}`;
  return `${p.contas ? "As contas do negócio" : p.anuncio ? "O preço de um anúncio" : "O preço de mercado"}: ${comAno(nomeModelo(p.entrada), p.entrada)}`;
}

/** "tabelauto-bmw-serie-3-de-2020". Só letras sem acentos, algarismos e hífenes. */
export const nomeFicheiro = (v: Pick<VistaPartilha, "carro">, inicio = "tabelauto") =>
  `${inicio}-${v.carro.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "")}`;
