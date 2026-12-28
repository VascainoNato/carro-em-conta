import type { FuncaoEquipa, TipoConta } from "@/types/conta.types";
import type { Colaborador, Convite } from "@/types/loja.types";
import { formatarData, formatarNumero, formatarQuando, iniciaisDe } from "./formatar";
import { cortarPagina } from "./paginas";
import { simples } from "./texto";

export type EstadoPessoa = "ativo" | "convidado" | "suspenso";
export type FiltroEquipa = "todos" | EstadoPessoa;
export type ColunaEquipa = "nome" | "consultas" | "desde";
export interface OrdemEquipa { por: ColunaEquipa; desce: boolean }
/** Uma linha da lista: alguém da loja, ou um convite por aceitar. */
export interface LinhaEquipa {
  id: string; convite: boolean; nome: string; /** Num convite, o email já está no nome. */ email: string | null; iniciais: string; funcao: string; /** Null no dono da loja, que não muda de função. */ cargo: FuncaoEquipa | null; dono: boolean;
  estado: EstadoPessoa; rotuloEstado: string; /** O prazo do convite acabou. */ expirado: boolean;
  consultas: string; desde: string; /** Até quanto compra sem se sugerir uma avaliação. */ limite: number | null;
  /** Para ordenar. */ numero: number; data: string;
}
/** Como se chama a função de cada pessoa dentro da loja. */
export const FUNCOES: Record<TipoConta, string> = { particular: "Particular", lojista: "Responsável", gerente: "Gerente", vendedor: "Vendedor" };

export const linhaDaPessoa = (c: Colaborador): LinhaEquipa => ({
  id: c.id, convite: false, nome: c.nome, email: c.email, iniciais: iniciaisDe(c.nome), funcao: FUNCOES[c.funcao], cargo: c.funcao === "gerente" || c.funcao === "vendedor" ? c.funcao : null, dono: c.funcao === "lojista",
  estado: c.suspenso ? "suspenso" : "ativo", rotuloEstado: c.suspenso ? "Suspenso" : "Ativo", expirado: false,
  consultas: formatarNumero(c.consultas), desde: formatarData(c.desde.slice(0, 10)), numero: c.consultas, data: c.desde, limite: c.limiteCompra ?? null,
});
export const linhaDoConvite = (c: Convite, agora: Date): LinhaEquipa => ({
  id: c.id, convite: true, nome: c.email, email: null, iniciais: "?", funcao: FUNCOES[c.funcao], cargo: c.funcao, dono: false,
  estado: "convidado", rotuloEstado: c.expirado ? "Convite expirado" : `Convite até ${formatarData(c.expiraEm.slice(0, 10))}`, expirado: c.expirado,
  consultas: "–", desde: `Enviado: ${formatarQuando(c.enviadoEm, agora)}`, numero: -1, data: c.enviadoEm, limite: null,
});

const grupo = (l: LinhaEquipa) => (l.dono ? 0 : l.convite ? 3 : l.cargo === "gerente" ? 1 : 2);
const COMPARAR: Record<ColunaEquipa, (a: LinhaEquipa, b: LinhaEquipa) => number> = {
  nome: (a, b) => a.nome.localeCompare(b.nome, "pt"),
  consultas: (a, b) => a.numero - b.numero,
  desde: (a, b) => a.data.localeCompare(b.data),
};

interface Vista { procura: string; filtro: FiltroEquipa; /** Sem escolha: o responsável, os gerentes, os vendedores e, no fim, os convites. */ ordem: OrdemEquipa | null; pagina: number; porPagina: number }
/** O que aparece na lista com a procura, o filtro, a ordem e a página escolhidos. */
export function montarEquipa(todas: LinhaEquipa[], { procura, filtro, ordem, pagina, porPagina }: Vista) {
  const texto = simples(procura.trim());
  const achadas = todas.filter((l) => simples(`${l.nome} ${l.email ?? ""}`).includes(texto));
  const contagens: Record<FiltroEquipa, number> = { todos: achadas.length, ativo: 0, convidado: 0, suspenso: 0 };
  for (const l of achadas) contagens[l.estado]++;
  const lista = achadas.filter((l) => filtro === "todos" || l.estado === filtro)
    .sort((a, b) => (ordem ? COMPARAR[ordem.por](a, b) * (ordem.desce ? -1 : 1) : grupo(a) - grupo(b)) || COMPARAR.nome(a, b));
  return { ...cortarPagina(lista, pagina, porPagina), contagens };
}
