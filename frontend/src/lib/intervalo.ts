import { z } from "zod";
import { textoAno } from "./formatar";
import { regras, validar } from "./regras";
import type { Filtro, Limites } from "@/types/mercado.types";

/** Todos os modelos da marca, na lista de modelos. Para a API é um modelo a null. */
export const TODOS_MODELOS = "*";

/** O mesmo valor da API (config/regras.ts): a partir daqui, os preços de um intervalo já dizem pouco. */
export const ANOS_INTERVALO_LARGO = 8;
const ANO_MINIMO = 1950;

/** "de 2008 a 2022 (15 anos)", se o intervalo for largo demais. Um lado em aberto conta até este ano, ou desde o ano mais antigo que se aceita. */
export function anosLargos({ anoMin, anoMax }: Limites, esteAno = new Date().getFullYear()): string | null {
  if (!anoMin && !anoMax) return null;
  const largura = (anoMax ?? Math.max(esteAno, anoMin ?? 0)) - (anoMin ?? ANO_MINIMO) + 1;
  return largura < ANOS_INTERVALO_LARGO ? null : `${textoAno({ anoMin, anoMax })}${anoMin && anoMax ? ` (${largura} anos)` : ""}`;
}
export const temIntervalo = (min?: number | null, max?: number | null) => typeof min === "number" || typeof max === "number";

/** Os limites de um pedido, sem os que não existem: só vão os que a pessoa escreveu. */
export function limitesDe({ anoMin, anoMax, kmMin, kmMax }: Limites): Limites {
  return Object.fromEntries(Object.entries({ anoMin, anoMax, kmMin, kmMax }).filter(([, v]) => typeof v === "number"));
}

/** Um valor que se pode escrever exato ou, com a caixa marcada, em intervalo. "Em" guarda a caixa. */
export type CampoComIntervalo = "ano" | "km" | "preco";
export type ValoresIntervalo = Partial<Record<`${CampoComIntervalo}${"Em" | "Min" | "Max"}`, string>>;
/** Quem não sabe o preço escolhe esta opção, e fica só com o preço de mercado. */
export const NAO_SEI = "nao-sei";
export const emIntervalo = (v: ValoresIntervalo, c: CampoComIntervalo) => v[`${c}Em`] === "intervalo";

const LIMITE: Record<CampoComIntervalo, z.ZodType<number | null>> = { ano: regras.anoOpcional, km: regras.kmOpcional, preco: regras.eurosOpcional.transform((n) => n || null) };
type Lido<C extends CampoComIntervalo> = { [K in C]: number | null } & { [K in `${C}Min` | `${C}Max`]?: number };

/** Lê os dois lados. Basta um deles; "falta" é a mensagem quando não há nenhum, ou null se o intervalo for opcional. */
export function lerIntervalo<C extends CampoComIntervalo>(v: ValoresIntervalo, c: C, falta: string | null): { dados?: Lido<C>; erros: Record<string, string> } {
  const min = `${c}Min` as const, max = `${c}Max` as const;
  const lado: z.ZodType<number | null> = LIMITE[c], { dados, erros } = validar(z.object({ min: lado, max: lado }), { min: v[min] ?? "", max: v[max] ?? "" });
  if (!dados) return { erros: { ...(erros.min && { [min]: erros.min }), ...(erros.max && { [max]: erros.max }) } };
  if (dados.min === null && dados.max === null && falta) return { erros: { [min]: falta } };
  if (dados.min !== null && dados.max !== null && dados.min > dados.max) return { erros: { [max]: "Tem de ser igual ou maior do que o primeiro." } };
  return { erros: {}, dados: { [c]: null, ...(dados.min !== null && { [min]: dados.min }), ...(dados.max !== null && { [max]: dados.max }) } as Lido<C> };
}

/** O valor exato ou o intervalo, conforme a caixa. */
export function lerExatoOuIntervalo<C extends CampoComIntervalo>(v: ValoresIntervalo & Record<C, string>, c: C, exato: z.ZodType<number | null>, falta: string | null): { dados?: Lido<C>; erros: Record<string, string> } {
  if (emIntervalo(v, c)) return lerIntervalo(v, c, falta);
  const { dados, erros } = validar(z.object({ valor: exato }), { valor: v[c] });
  return dados ? { dados: { [c]: dados.valor } as Lido<C>, erros: {} } : { erros: { [c]: erros.valor! } };
}

/** O que se pergunta antes de pesquisar um intervalo largo demais. Null quando não é preciso perguntar. */
export function perguntaIntervalo(pedidos: (Pick<Filtro, "marca" | "modelo"> & Limites)[], nome: (f: Pick<Filtro, "marca" | "modelo">) => string): string | null {
  const largos = pedidos.flatMap((p) => { const anos = anosLargos(p); return anos ? [{ anos, nome: nome(p) }] : []; });
  if (!largos.length) return null;
  const quais = pedidos.length === 1 ? largos[0].anos : new Intl.ListFormat("pt-PT").format(largos.map((l) => `${l.nome} ${l.anos}`));
  return `Escolheu ${pedidos.length === 1 ? "veículos " : ""}${quais}. Os preços podem variar muito entre os mais antigos e os mais recentes, e o preço de mercado pode ser menos exato.`;
}
