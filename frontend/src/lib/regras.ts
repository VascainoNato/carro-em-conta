import { z } from "zod";
import { lerEuros, lerInteiro } from "./formatar";

/** Regras de validação do site. Cada uma lê o texto do campo e devolve o número pronto a enviar. */
const MAXIMO_EUROS = 5_000_000;
const numero = (ler: (texto: string) => number | null, mensagem: string) => z.string().transform(ler).pipe(z.number(mensagem));
const euros = z.number().max(MAXIMO_EUROS, "O valor máximo é 5.000.000 €.");

const ANO = "Indique o ano com 4 dígitos, por exemplo 2009.";
const KM = "Indique os quilómetros, por exemplo 206.000.";

/** Confere o último algarismo, que se calcula a partir dos outros. Não prova a quem pertence o NIF. */
export function nifValido(nif: string) {
  if (!/^[1-9]\d{8}$/.test(nif)) return false;
  const resto = [...nif.slice(0, 8)].reduce((s, d, i) => s + Number(d) * (9 - i), 0) % 11;
  return Number(nif[8]) === (resto < 2 ? 0 : 11 - resto);
}

export const regras = {
  /** Uma linha de texto, como um nome ou uma rua. */
  texto: (min: number, max: number, mensagem: string) => z.string().trim().min(min, mensagem).max(max, `Use até ${max} caracteres.`),
  /** Um texto que pode ficar vazio. */
  textoOpcional: (max: number) => z.string().trim().max(max, `Use até ${max} caracteres.`),
  nif: z.string().transform((t) => t.replace(/\D/g, "")).refine(nifValido, "O NIF não é válido. Confirme os 9 dígitos."),
  codigoPostal: z.string().regex(/^\d{4}-\d{3}$/, "Indique o código postal completo, por exemplo 1000-001."),
  codigo: z.string().regex(/^\d{6}$/, "Introduza os 6 dígitos do código."),
  obrigatorio: (mensagem: string) => z.string().min(1, mensagem),
  email: z.string().trim().pipe(z.email("Indique o email completo, por exemplo nome@exemplo.pt.")),
  opcional: z.string().transform((t) => t || null),
  ano: numero(lerInteiro, ANO).refine((n) => n >= 1950 && n <= 2039, ANO),
  anoOpcional: z.string().transform(lerInteiro).pipe(z.number().min(1950, ANO).max(2039, ANO).nullable()),
  kmOpcional: z.string().transform(lerInteiro).pipe(z.number().max(2_000_000, "O máximo é 2.000.000 km.").nullable()),
  dataOpcional: z.string().transform((t) => t || null).pipe(z.iso.date("Indique uma data completa.").nullable()),
  km: numero(lerInteiro, KM).refine((n) => n <= 2_000_000, "O máximo é 2.000.000 km."),
  /** Um preço: tem de ser maior do que zero. */
  preco: (mensagem: string) => numero(lerEuros, mensagem).refine((n) => n > 0, mensagem).pipe(euros),
  /** Um valor obrigatório que pode ser zero, como o lucro. */
  euros: (mensagem: string) => numero(lerEuros, mensagem).pipe(euros),
  eurosOpcional: z.string().transform(lerEuros).pipe(euros.nullable()),
  /** Um lucro em percentagem, que pode ter casas decimais. */
  percentagem: (mensagem: string, maximo: number) => numero(lerEuros, mensagem).pipe(z.number().max(maximo, `A percentagem não pode passar de ${maximo}%.`)),
  desconto: z.string().transform((t) => lerInteiro(t) ?? 0).pipe(z.number().max(50, "O desconto de negociação não pode passar de 50%.")),
};

export type Erros<T> = Partial<Record<keyof T, string>>;

/** Aplica as regras e devolve os dados prontos, ou a primeira mensagem de cada campo. */
export function validar<E extends z.ZodType, T extends object>(esquema: E, valores: T): { dados?: z.output<E>; erros: Erros<T> } {
  const r = esquema.safeParse(valores);
  if (r.success) return { dados: r.data, erros: {} };
  const erros: Erros<T> = {};
  for (const { path, message } of r.error.issues) erros[path[0] as keyof T] ??= message;
  return { erros };
}
