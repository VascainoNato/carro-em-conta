import { z } from "zod";
import type { Opcao } from "@/types/ecra.types";
import type { FiltroSolicitacoes } from "@/types/solicitacao.types";
import { formatarData } from "./formatar";
import { regras } from "./regras";

export type CampoSolicitacoes = keyof FiltroSolicitacoes;
/** O que está escrito em cada campo. */
export type ValoresSolicitacoes = Record<CampoSolicitacoes, string>;
export const SEM_VALORES: ValoresSolicitacoes = { estado: "", operacao: "", dataMin: "", dataMax: "" };
export const CAMPOS_SOLICITACOES = Object.keys(SEM_VALORES) as CampoSolicitacoes[];
export const SITUACOES: Opcao[] = [{ valor: "", rotulo: "Todas" }, { valor: "aberta", rotulo: "Abertas" }, { valor: "pausada", rotulo: "Pausadas" }, { valor: "encerrada", rotulo: "Encerradas" }];
export const NEGOCIOS: Opcao[] = [{ valor: "", rotulo: "Compra e venda" }, { valor: "comprar", rotulo: "Só compra" }, { valor: "vender", rotulo: "Só venda" }];

const da = (opcoes: Opcao[]) => z.string().refine((v) => opcoes.some((o) => o.valor === v), "Escolha uma opção da lista.");
/** As mesmas regras da API, que volta sempre a conferir. */
export const filtrosSolicitacoesSchema = z.object({ estado: da(SITUACOES), operacao: da(NEGOCIOS), dataMin: regras.dataOpcional, dataMax: regras.dataOpcional })
  .superRefine((f, ctx) => { if (f.dataMin && f.dataMax && f.dataMin > f.dataMax) ctx.addIssue({ code: "custom", path: ["dataMax"], message: "Tem de ser igual ou maior do que o primeiro." }); })
  // Os campos vazios não são filtros.
  .transform((f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v)) as FiltroSolicitacoes);

export const escreverFiltros = (f: FiltroSolicitacoes): ValoresSolicitacoes => ({ ...SEM_VALORES, ...f });
/** O endereço pode ter sido escrito à mão: um filtro que não serve é como se não estivesse lá. */
export function lerFiltros(p: URLSearchParams): FiltroSolicitacoes {
  const lido = Object.fromEntries(CAMPOS_SOLICITACOES.map((c) => [c, p.get(c) ?? ""])) as ValoresSolicitacoes, r = filtrosSolicitacoesSchema.safeParse(lido);
  if (r.success) return r.data;
  const maus = new Set(r.error.issues.map((i) => i.path[0]));
  return filtrosSolicitacoesSchema.safeParse(Object.fromEntries(CAMPOS_SOLICITACOES.map((c) => [c, maus.has(c) ? "" : lido[c]]))).data ?? {};
}

export interface EtiquetaSolicitacoes { id: string; texto: string; campos: CampoSolicitacoes[] }
/** Uma por filtro em uso, para se ver o que está a filtrar com o painel fechado. */
export function etiquetasDe({ estado, operacao, dataMin: de, dataMax: ate }: FiltroSolicitacoes): EtiquetaSolicitacoes[] {
  const nome = (opcoes: Opcao[], v: string) => opcoes.find((o) => o.valor === v)!.rotulo;
  const datas = !de ? ate && `até ${formatarData(ate)}` : !ate ? `a partir de ${formatarData(de)}` : de === ate ? formatarData(de) : `${formatarData(de)} a ${formatarData(ate)}`;
  return [
    ...(estado ? [{ id: "estado", texto: `Situação: ${nome(SITUACOES, estado).toLowerCase()}`, campos: ["estado" as const] }] : []),
    ...(operacao ? [{ id: "operacao", texto: nome(NEGOCIOS, operacao), campos: ["operacao" as const] }] : []),
    ...(de || ate ? [{ id: "data", texto: `Data do pedido: ${datas}`, campos: ["dataMin" as const, "dataMax" as const] }] : []),
  ];
}
