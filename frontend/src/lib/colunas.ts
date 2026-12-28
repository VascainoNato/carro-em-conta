import { z } from "zod";
import type { Opcao } from "@/types/ecra.types";
import type { Coluna, PedidoQuadro, QuadroLoja } from "@/types/processo.types";

export const COLUNAS_MAXIMO = 12, NOME_MAXIMO = 30;
/** As três da avaliação do gerente só fazem sentido juntas. */
export const DA_AVALIACAO: Coluna[] = ["avaliacao", "alteracoes", "aprovadas"];
/** Uma coluna a ser editada. As novas ainda não têm id. */
export interface LinhaColuna { chave: string; id: string | null; origem: Coluna | null; nome: string; total: number }
export interface Edicao { versao: number; linhas: LinhaColuna[]; /** As que saem ou já estavam de fora. */ fora: (LinhaColuna & { usada: boolean })[]; destinos: Record<string, string> }

export const fixa = (l: LinhaColuna) => l.origem === "consultas" || l.origem === "concluidas";
const daAvaliacao = (l: LinhaColuna) => l.origem !== null && DA_AVALIACAO.includes(l.origem);

export function comecarEdicao({ versao, colunas }: QuadroLoja): Edicao {
  const linhas = colunas.map((c) => ({ chave: c.id, id: c.id, origem: c.origem, nome: c.nome, total: c.total, ativa: c.ativa }));
  return { versao, linhas: linhas.filter((l) => l.ativa).map(semAtiva), fora: linhas.filter((l) => !l.ativa).map((l) => ({ ...semAtiva(l), usada: false })), destinos: {} };
}
const semAtiva = ({ chave, id, origem, nome, total }: LinhaColuna): LinhaColuna => ({ chave, id, origem, nome, total });

/** As que saem com esta: a própria ou, na avaliação, as três. */
const juntoCom = (l: LinhaColuna) => (x: LinhaColuna) => (daAvaliacao(l) ? daAvaliacao(x) : x.chave === l.chave);
export function tirarColuna(e: Edicao, chave: string): Edicao {
  const l = e.linhas.find((x) => x.chave === chave);
  if (!l || fixa(l)) return e;
  const sai = juntoCom(l), saem = e.linhas.filter(sai), ids = saem.map((x) => x.id);
  return {
    ...e, linhas: e.linhas.filter((x) => !sai(x)), fora: [...e.fora, ...saem.filter((x) => x.id).map((x) => ({ ...x, usada: true }))],
    // Quem ia para uma das que saem tem de escolher outra vez.
    destinos: Object.fromEntries(Object.entries(e.destinos).filter(([, para]) => !ids.includes(para))),
  };
}
/** Volta para antes das concluídas, e as da avaliação para logo a seguir à primeira. */
export function reporColuna(e: Edicao, chave: string): Edicao {
  const l = e.fora.find((x) => x.chave === chave);
  if (!l) return e;
  const volta = juntoCom(l), voltam = e.fora.filter(volta).map(semAtiva), onde = daAvaliacao(l) ? 1 : e.linhas.length - 1;
  return { ...e, linhas: [...e.linhas.slice(0, onde), ...voltam, ...e.linhas.slice(onde)], fora: e.fora.filter((x) => !volta(x)), destinos: Object.fromEntries(Object.entries(e.destinos).filter(([de]) => !voltam.some((x) => x.id === de))) };
}
export const juntarColuna = (e: Edicao, chave: string): Edicao => ({ ...e, linhas: [...e.linhas.slice(0, -1), { chave, id: null, origem: null, nome: "", total: 0 }, ...e.linhas.slice(-1)] });
/** A primeira e a última não saem do lugar. */
export function moverColuna(e: Edicao, chave: string, para: number): Edicao {
  const de = e.linhas.findIndex((l) => l.chave === chave);
  if (de < 1 || de > e.linhas.length - 2 || para < 1 || para > e.linhas.length - 2 || de === para) return e;
  const linhas = [...e.linhas], [l] = linhas.splice(de, 1);
  linhas.splice(para, 0, l);
  return { ...e, linhas };
}

/** As que saem com consultas lá dentro, e para onde podem ir. Nunca para as da avaliação: ninguém as avaliou. */
export const porArrumar = (e: Edicao): { id: string; nome: string; total: number; opcoes: Opcao[] }[] => {
  const opcoes = e.linhas.filter((l) => l.id && (l.origem === null || l.origem === "consultas" || l.origem === "proposta")).map((l) => ({ valor: l.id!, rotulo: l.nome || "Sem nome" }));
  return e.fora.filter((l) => l.usada && l.total > 0).map((l) => ({ id: l.id!, nome: l.nome, total: l.total, opcoes: [{ valor: "", rotulo: "Escolha a coluna" }, ...opcoes] }));
};

const NOME = z.string().trim().min(1, "Escreva o nome da coluna.").max(NOME_MAXIMO, `Use até ${NOME_MAXIMO} caracteres.`);
/** As chaves dos erros são as da linha ou, nas que saem, o id. */
export function lerEdicao(e: Edicao): { pedido: PedidoQuadro | null; erros: Record<string, string> } {
  const erros: Record<string, string> = {}, vistos = new Set<string>();
  for (const l of e.linhas) {
    const r = NOME.safeParse(l.nome), nome = l.nome.trim().toLocaleLowerCase("pt");
    if (!r.success) erros[l.chave] = r.error.issues[0].message;
    else if (vistos.has(nome)) erros[l.chave] = "Já há uma coluna com este nome.";
    vistos.add(nome);
  }
  for (const c of porArrumar(e)) if (!e.destinos[c.id]) erros[c.id] = "Escolha para onde vão estas consultas.";
  return { erros, pedido: Object.keys(erros).length ? null : { versao: e.versao, colunas: e.linhas.map((l) => ({ id: l.id, nome: l.nome.trim() })), destinos: e.destinos } };
}
