import { z } from "zod";
import type { CampoFormulario, CampoIntervalo, CampoOpcoes, Opcao } from "@/types/ecra.types";
import type { Agora, ContasEmUso, Pontos, Ponto, Preco, PrecosVistos, VistaMudanca, VistaPreco } from "@/types/processo.types";
import { formatarEuros, formatarValor } from "./formatar";
import { escreverEuros } from "./mascara";
import { regras, validar, type Erros } from "./regras";
import { TONS } from "./tons";

/** Um preço para apresentar ao cliente, como se escreve num formulário. "precoEm" vazio é "Ainda não sei". */
export interface EscritoPreco { precoEm: "" | "certo" | "intervalo"; precoDe: string; precoAte: string }
export const SEM_PRECO: EscritoPreco = { precoEm: "", precoDe: "", precoAte: "" };
export const escreverPreco = (p: Preco | null | undefined): EscritoPreco => (p ? { precoEm: p.de === null ? "certo" : "intervalo", precoDe: escreverEuros(p.de), precoAte: escreverEuros(p.ate) } : SEM_PRECO);

const FALTA = "Indique o preço.", CERTO = z.object({ precoAte: regras.preco(FALTA) });
export const INTERVALO = z.object({ precoDe: regras.preco(FALTA), precoAte: regras.preco(FALTA) }).refine((p) => p.precoDe < p.precoAte, { path: ["precoAte"], error: "Indique um valor acima do primeiro." });
/** Null sem erros é "Ainda não sei". */
export function lerPreco(v: EscritoPreco): { preco: Preco | null; erros: Erros<EscritoPreco> } {
  if (v.precoEm === "") return { preco: null, erros: {} };
  if (v.precoEm === "certo") { const { dados, erros } = validar(CERTO, v); return { preco: dados ? { de: null, ate: dados.precoAte } : null, erros }; }
  const { dados, erros } = validar(INTERVALO, v);
  return { preco: dados ? { de: dados.precoDe, ate: dados.precoAte } : null, erros };
}

export const CAMINHOS: Opcao[] = [{ valor: "", rotulo: "Ainda não sei" }, { valor: "certo", rotulo: "Preço certo" }, { valor: "intervalo", rotulo: "Intervalo" }];
/** Os campos de um preço. "limite" é quando o escreve o gerente: aí tem sempre valor, e diz até onde se pode ir. */
export function camposPreco(v: EscritoPreco, erros: Erros<EscritoPreco>, { comprar, limite }: { comprar: boolean; limite: boolean }): (CampoOpcoes | CampoFormulario | CampoIntervalo)[] {
  const euros = (id: "precoDe" | "precoAte", rotulo: string, ajuda?: string): CampoFormulario => ({ id, rotulo, valor: v[id], mascara: "euros", erro: erros[id], ajuda });
  const ajuda = !limite ? undefined : comprar ? "O segundo valor é o máximo a pagar." : "O primeiro valor é o mínimo a aceitar.";
  return [
    { id: "precoEm", legenda: limite ? "Como quer indicar o preço" : "Preço a apresentar ao cliente", valor: v.precoEm, botoes: limite ? CAMINHOS.slice(1) : CAMINHOS, ajuda: v.precoEm === "" ? "O gerente pode indicar o preço ao aprovar." : undefined },
    ...(v.precoEm === "certo" ? [euros("precoAte", !limite ? "Preço" : comprar ? "Preço máximo a pagar" : "Preço a anunciar")] : []),
    ...(v.precoEm === "intervalo" ? [{ id: "intervalo", tipo: "preco" as const, rotulo: "Intervalo de preço", caixa: null, marcado: true, exato: null, limites: [euros("precoDe", "De"), euros("precoAte", "Até")], ajuda }] : []),
  ];
}

export const textoPreco = (p: Preco | null) => (p === null ? "Por indicar" : p.de === null ? formatarValor(p.ate) : `${formatarValor(p.de)} a ${formatarValor(p.ate)}`);

/** O preço de uma proposta, certo ou em intervalo. */
export const precoDaProposta = (p: { precoDe: number | null; preco: number }) => textoPreco({ de: p.precoDe, ate: p.preco });

/** Só o que se conseguiu calcular. */
export const montarPrecos = ({ de, ate }: PrecosVistos): VistaPreco[] => [de, ate].flatMap((p) => (p ? [{
  preco: formatarValor(p.preco), lucro: p.lucro === null ? null : `${formatarEuros(p.lucro)}${p.margem === null ? "" : ` (${String(p.margem).replace("-", "−").replace(".", ",")}% deste preço)`}`, veredicto: p.veredicto && { tom: TONS[p.veredicto.codigo], mensagem: p.veredicto.mensagem },
  mercado: p.mercado === null ? null : p.mercado.diferenca === 0 ? "Igual ao preço de mercado" : `${formatarEuros(Math.abs(p.mercado.diferenca))} ${p.mercado.diferenca < 0 ? "abaixo" : "acima"} do preço de mercado`,
}] : []));

export const NOMES_PONTO: Record<Ponto, string> = { preco: "Preço a apresentar", lucro: "Lucro pretendido", reparacao: "Reparações e despesas", iva: "IVA sobre a margem", carro: "Dados do veículo", outro: "Outro assunto" };
export const PONTOS = Object.keys(NOMES_PONTO) as Ponto[];
export const textoLucro = (c: Pick<ContasEmUso, "objetivo" | "objetivoEm">) => (!c.objetivoEm || c.objetivoEm === "euros" ? formatarValor(c.objetivo) : `${String(c.objetivo).replace(".", ",")}% ${c.objetivoEm === "percentagem" ? "da compra" : "da venda"}`);
export const textoIva = (iva: boolean) => (iva ? "Incluído" : "Não incluído");
/** Como está cada ponto neste momento. Null nos que são só texto, e nos que não se aplicam. */
export const valorAgora = (ponto: Ponto, { preco, contas }: Agora): string | null =>
  ponto === "preco" ? textoPreco(preco) : !contas ? null : ponto === "lucro" ? textoLucro(contas) : ponto === "reparacao" ? formatarValor(contas.reparacao) : ponto === "iva" ? textoIva(contas.iva) : null;
/** O que o gerente pediu, ponto a ponto. */
export function montarPontos(p: Pontos, agora: Agora): VistaMudanca[] {
  const pedido: Record<Ponto, string | undefined> = { preco: p.preco && textoPreco(p.preco), lucro: p.lucro && textoLucro(p.lucro), reparacao: p.reparacao === undefined ? undefined : formatarValor(p.reparacao), iva: p.iva === undefined ? undefined : textoIva(p.iva), carro: p.carro, outro: p.outro };
  return PONTOS.flatMap((ponto) => (pedido[ponto] === undefined ? [] : [{ rotulo: NOMES_PONTO[ponto], antes: valorAgora(ponto, agora), depois: pedido[ponto] }]));
}
