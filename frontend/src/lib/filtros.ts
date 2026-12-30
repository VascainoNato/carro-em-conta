import { z } from "zod";
import type { FiltrosAvancados } from "@/types/consulta.types";
import type { Opcao } from "@/types/ecra.types";
import { formatarData, formatarKm, formatarValor } from "./formatar";
import { aplicarMascara } from "./mascara";
import { regras } from "./regras";

/** Os intervalos, pela ordem em que se veem. Cada um tem dois campos, "…Min" e "…Max". */
export const INTERVALOS = ["data", "ano", "km", "preco", "valor"] as const;
export type Intervalo = (typeof INTERVALOS)[number];
export type CampoFiltro = "nome" | "veiculo" | "resultado" | `${Intervalo}${"Min" | "Max"}`;
/** O que está escrito em cada campo. */
export type ValoresFiltro = Record<CampoFiltro, string>;

export const SEM_FILTROS: ValoresFiltro = { nome: "", veiculo: "", resultado: "", dataMin: "", dataMax: "", anoMin: "", anoMax: "", kmMin: "", kmMax: "", precoMin: "", precoMax: "", valorMin: "", valorMax: "" };
const CAMPOS = Object.keys(SEM_FILTROS) as CampoFiltro[];
export const LEGENDAS: Record<Intervalo, string> = { data: "Data da consulta", ano: "Ano do veículo", km: "Quilómetros", preco: "Preço que indicou", valor: "Preço do resultado" };
/** Os códigos da API (RESULTADOS, em consulta.types.ts do backend), com as palavras que a lista mostra. */
export const RESULTADOS: Opcao[] = [
  { valor: "", rotulo: "Todos" }, { valor: "bom-preco", rotulo: "Bom preço" }, { valor: "preco-normal", rotulo: "Preço normal" }, { valor: "caro", rotulo: "Caro" },
  { valor: "compensa", rotulo: "Compensa" }, { valor: "so-se-baixar", rotulo: "Só se baixar" }, { valor: "acima-do-limite", rotulo: "Acima do limite" },
  { valor: "cabe-no-mercado", rotulo: "Adequado ao mercado" }, { valor: "apertado", rotulo: "Possível, mas apertado" }, { valor: "dificil", rotulo: "Difícil" }, { valor: "sem-avaliacao", rotulo: "Sem avaliação" },
];

const { textoOpcional, dataOpcional: data, anoOpcional: ano, kmOpcional: km, eurosOpcional: euros } = regras;
/** O "até" não pode ficar antes do "de". */
export function conferirIntervalo(de: string | number | null, ate: string | number | null, campo: string, ctx: z.core.$RefinementCtx) {
  if (de !== null && ate !== null && de > ate) ctx.addIssue({ code: "custom", path: [campo], message: "Tem de ser igual ou maior do que o primeiro." });
}
/** "2015 a 2018", "a partir de 2015", "até 2018". Null se não filtra. */
export function textoIntervalo<T extends string | number>(de: T | undefined, ate: T | undefined, ler: (v: T) => string): string | null {
  if (de === undefined) return ate === undefined ? null : `até ${ler(ate)}`;
  return ate === undefined ? `a partir de ${ler(de)}` : de === ate ? ler(de) : `${ler(de)} a ${ler(ate)}`;
}
/** As mesmas regras da API, que volta sempre a conferir. */
export const filtrosSchema = z.object({
  nome: textoOpcional(60), veiculo: textoOpcional(60), resultado: z.string().refine((r) => RESULTADOS.some((o) => o.valor === r), "Escolha um resultado da lista."),
  dataMin: data, dataMax: data, anoMin: ano, anoMax: ano, kmMin: km, kmMax: km, precoMin: euros, precoMax: euros, valorMin: euros, valorMax: euros,
}).superRefine((f, ctx) => {
  for (const i of INTERVALOS) conferirIntervalo(f[`${i}Min`], f[`${i}Max`], `${i}Max`, ctx);
// Os campos vazios não são filtros.
}).transform((f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null && v !== "")) as FiltrosAvancados);

/** Como ficam escritos nos campos. */
export function escreverFiltros(f: FiltrosAvancados): ValoresFiltro {
  const escrever = (c: CampoFiltro) => {
    const v = f[c];
    if (v === undefined) return "";
    return c.startsWith("km") ? aplicarMascara(String(v), "km") : /^(preco|valor)/.test(c) ? aplicarMascara(String(v).replace(".", ","), "euros") : String(v);
  };
  return Object.fromEntries(CAMPOS.map((c) => [c, escrever(c)])) as ValoresFiltro;
}
/** O endereço pode ter sido escrito à mão: um filtro que não serve é como se não estivesse lá. */
export function lerFiltros(p: URLSearchParams): FiltrosAvancados {
  const lido = Object.fromEntries(CAMPOS.map((c) => { const t = p.get(c) ?? ""; return [c, /^(ano|km|preco|valor)/.test(c) ? (/^\d+(\.\d{1,2})?$/.test(t) ? t.replace(".", ",") : "") : t]; })) as ValoresFiltro;
  const r = filtrosSchema.safeParse(lido);
  if (r.success) return r.data;
  const maus = new Set(r.error.issues.map((i) => i.path[0])), resto = Object.fromEntries(CAMPOS.map((c) => [c, maus.has(c) ? "" : lido[c]]));
  return filtrosSchema.safeParse(resto).data ?? {};
}

export interface Etiqueta { id: string; texto: string; campos: CampoFiltro[] }
const FORMATOS: Record<Intervalo, (v: string | number) => string> = { data: (v) => formatarData(String(v)), ano: String, km: (v) => formatarKm(Number(v)), preco: (v) => formatarValor(Number(v)), valor: (v) => formatarValor(Number(v)) };
/** Uma por filtro em uso, para se ver o que está a filtrar com o painel fechado. */
export function etiquetasDe(f: FiltrosAvancados): Etiqueta[] {
  const simples: Etiqueta[] = [];
  if (f.nome) simples.push({ id: "nome", texto: `Nome ou número: ${f.nome}`, campos: ["nome"] });
  if (f.veiculo) simples.push({ id: "veiculo", texto: `Veículo: ${f.veiculo}`, campos: ["veiculo"] });
  if (f.resultado) simples.push({ id: "resultado", texto: `Resultado: ${RESULTADOS.find((r) => r.valor === f.resultado)?.rotulo}`, campos: ["resultado"] });
  return [...simples, ...INTERVALOS.flatMap((i): Etiqueta[] => {
    const texto = textoIntervalo(f[`${i}Min`], f[`${i}Max`], FORMATOS[i]);
    return texto === null ? [] : [{ id: i, texto: `${LEGENDAS[i]}: ${texto}`, campos: [`${i}Min`, `${i}Max`] }];
  })];
}
export const tirar = (f: FiltrosAvancados, campos: CampoFiltro[]): FiltrosAvancados => Object.fromEntries(Object.entries(f).filter(([c]) => !campos.includes(c as CampoFiltro)));
