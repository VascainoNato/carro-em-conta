import type { Concelho, MoradaPostal, PassoRegisto } from "@/types/conta.types";
import type { Etapa } from "@/types/percurso.types";
import type { Perfil } from "@/types/simulacao.types";
import { simples } from "./texto";

const MAXIMO = 12;
/** Um texto que cabe numa matrícula. */
export const cortar = (texto: string) => (texto.length > MAXIMO ? `${texto.slice(0, MAXIMO - 1)}…` : texto);

export const caminhoRegisto = (perfil: Perfil) => `/criar-conta/${perfil === "lojista" ? "profissional" : "particular"}`;

const NOMES = { perfil: "Perfil", dados: "Dados", morada: "Morada", codigo: "Código", pronto: "Pronto" };
const ORDEM = Object.keys(NOMES) as (keyof typeof NOMES)[];

/** Os passos já feitos têm ligação para voltar atrás, menos depois de a conta estar criada. */
export function montarEtapasRegisto(atual: "perfil" | PassoRegisto | "pronto", perfil?: Perfil): Etapa[] {
  const caminho = perfil && caminhoRegisto(perfil);
  const hrefs: Record<string, string | undefined> = { perfil: "/criar-conta", dados: caminho, morada: `${caminho}?passo=morada` };
  return ORDEM.map((id, i) => {
    const estado = i < ORDEM.indexOf(atual) || atual === "pronto" ? "feita" : id === atual ? "atual" : "por-fazer";
    return { id, nome: NOMES[id], estado: atual === "pronto" && id === "pronto" ? "atual" : estado, href: estado === "feita" && atual !== "pronto" ? hrefs[id] : undefined };
  });
}

/** Há nomes repetidos, como Lagoa: o distrito vai sempre ao lado. */
export const nomeConcelho = (c: Concelho) => `${c.nome} (${c.distrito})`;

/** Os concelhos que batem certo com o que se escreveu: primeiro os que começam assim, depois os que têm esse texto, e só no fim os desse distrito. */
export function sugerirConcelhos(texto: string, concelhos: Concelho[]): string[] {
  const procurado = simples(texto);
  const nota = (c: Concelho) => {
    const nome = simples(c.nome);
    return nome.startsWith(procurado) ? 0 : nome.includes(procurado) ? 1 : simples(nomeConcelho(c)).includes(procurado) ? 2 : 3;
  };
  return concelhos.map((c) => ({ c, n: nota(c) })).filter((x) => x.n < 3).sort((a, b) => a.n - b.n).map((x) => nomeConcelho(x.c));
}

/** O código do concelho escrito, com ou sem acentos. Só pelo nome, se não houver outro igual. */
export function codigoConcelho(texto: string, concelhos: Concelho[]): string | undefined {
  const procurado = simples(texto);
  const completo = concelhos.find((c) => simples(nomeConcelho(c)) === procurado);
  if (completo) return completo.codigo;
  const iguais = concelhos.filter((c) => simples(c.nome) === procurado);
  return iguais.length === 1 ? iguais[0].codigo : undefined;
}

export interface CamposMorada { rua: string; localidade: string; concelho: string }
export const SEM_MORADA: CamposMorada = { rua: "", localidade: "", concelho: "" };

/** O que o código postal permite preencher. Com várias ruas, é a pessoa que escreve a sua. */
export const camposDaMorada = (m: MoradaPostal): CamposMorada => ({ rua: m.ruas.length === 1 ? m.ruas[0] : "", localidade: m.localidade, concelho: nomeConcelho(m.concelho) });

/** Preenche os campos vazios e os que vieram do código anterior. O que a pessoa escreveu fica como está. */
export function juntarMorada<T extends CamposMorada>(valores: T, nova: CamposMorada, anterior: CamposMorada): T {
  const campo = (id: keyof CamposMorada) => (!valores[id].trim() || valores[id] === anterior[id] ? nova[id] : valores[id]);
  return { ...valores, rua: campo("rua"), localidade: campo("localidade"), concelho: campo("concelho") };
}

const RUAS_NA_AJUDA = 3;
export function ajudaRua(ruas: string[], rua: string): string | undefined {
  if (ruas.length === 1) return rua === ruas[0] ? "Acrescente o número da porta." : undefined;
  if (!ruas.length || rua.trim()) return undefined;
  return ruas.length <= RUAS_NA_AJUDA ? `Este código postal é de: ${ruas.join("; ")}.` : `Este código postal tem ${ruas.length} ruas. Escreva a sua.`;
}
