import { regras, validar, type Erros } from "@/lib/regras";
import type { Interesse, Prazo } from "@/types/consulta.types";
import type { CampoEscolha, Opcao } from "@/types/ecra.types";
import type { Operacao } from "@/types/simulacao.types";
import { z } from "zod";

/** O que se escreve no formulário. Vazio é por escolher. */
export interface ValoresInteresse { intencao?: string; prazo?: string }

const ESCOLHER: Opcao = { valor: "", rotulo: "Escolher" };
export const PRAZOS: Record<Prazo, string> = { imediato: "De imediato", "1-mes": "Até 1 mês", "3-meses": "Até 3 meses", "sem-data": "Sem data" };
const INTENCOES: Record<Operacao, string> = { comprar: "Comprar um veículo", vender: "Vender o veículo" };

const FALTA_INTENCAO = "Escolha o que pretende.", FALTA_PRAZO = "Escolha quando.";
/** Só quem vai mesmo comprar ou vender diz quando. */
export function lerInteresse(v: ValoresInteresse): { interesse?: Interesse; erros: Erros<Required<ValoresInteresse>> } {
  const { dados, erros } = validar(z.object({ intencao: regras.obrigatorio(FALTA_INTENCAO) }), { intencao: v.intencao ?? "" });
  if (!dados) return { erros };
  if (dados.intencao === "valor") return { erros: {}, interesse: { intencao: "valor", prazo: null } };
  return v.prazo ? { erros: {}, interesse: { intencao: "negocio", prazo: v.prazo as Prazo } } : { erros: { prazo: FALTA_PRAZO } };
}
export const escreverInteresse = (i?: Interesse | null): ValoresInteresse => (i ? { intencao: i.intencao, prazo: i.prazo ?? "" } : {});

export function camposInteresse(v: ValoresInteresse, operacao: Operacao, erros: Erros<Required<ValoresInteresse>> = {}): CampoEscolha[] {
  return [
    { id: "intencao", rotulo: "O que pretende?", valor: v.intencao ?? "", erro: erros.intencao, opcoes: [ESCOLHER, { valor: "negocio", rotulo: INTENCOES[operacao] }, { valor: "valor", rotulo: "Só saber o valor" }] },
    ...(v.intencao === "negocio" ? [{ id: "prazo", rotulo: "Quando?", valor: v.prazo ?? "", erro: erros.prazo, opcoes: [ESCOLHER, ...Object.entries(PRAZOS).map(([valor, rotulo]) => ({ valor, rotulo }))] }] : []),
  ];
}
