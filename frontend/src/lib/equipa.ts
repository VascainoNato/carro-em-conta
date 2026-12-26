import type { Colaborador, Convite } from "@/types/loja.types";
import { formatarData, formatarNumero, formatarQuando, iniciaisDe } from "./formatar";
import { simples } from "./texto";

export type EstadoPessoa = "ativo" | "convidado" | "suspenso";
export type FiltroEquipa = "todos" | EstadoPessoa;
export type ColunaEquipa = "nome" | "consultas" | "desde";
export interface OrdemEquipa { por: ColunaEquipa; desce: boolean }
/** Uma linha da lista: alguém da loja, ou um convite por aceitar. */
export interface LinhaEquipa {
  id: string; convite: boolean; nome: string; /** Num convite, o email já está no nome. */ email: string | null; iniciais: string; funcao: string; dono: boolean;
  estado: EstadoPessoa; rotuloEstado: string; /** O prazo do convite acabou. */ expirado: boolean;
  consultas: string; desde: string;
  /** Para ordenar. */ numero: number; data: string;
}
export const POR_PAGINA = 10;
const FUNCOES = { particular: "Particular", lojista: "Responsável", vendedor: "Vendedor" };

export const linhaDaPessoa = (c: Colaborador): LinhaEquipa => ({
  id: c.id, convite: false, nome: c.nome, email: c.email, iniciais: iniciaisDe(c.nome), funcao: FUNCOES[c.funcao], dono: c.funcao === "lojista",
  estado: c.suspenso ? "suspenso" : "ativo", rotuloEstado: c.suspenso ? "Suspenso" : "Ativo", expirado: false,
  consultas: formatarNumero(c.consultas), desde: formatarData(c.desde.slice(0, 10)), numero: c.consultas, data: c.desde,
});
export const linhaDoConvite = (c: Convite, agora: Date): LinhaEquipa => ({
  id: c.id, convite: true, nome: c.email, email: null, iniciais: "?", funcao: "Vendedor", dono: false,
  estado: "convidado", rotuloEstado: c.expirado ? "Convite expirado" : `Convite até ${formatarData(c.expiraEm.slice(0, 10))}`, expirado: c.expirado,
  consultas: "–", desde: `Enviado: ${formatarQuando(c.enviadoEm, agora)}`, numero: -1, data: c.enviadoEm,
});

const grupo = (l: LinhaEquipa) => (l.dono ? 0 : l.convite ? 2 : 1);
const COMPARAR: Record<ColunaEquipa, (a: LinhaEquipa, b: LinhaEquipa) => number> = {
  nome: (a, b) => a.nome.localeCompare(b.nome, "pt"),
  consultas: (a, b) => a.numero - b.numero,
  desde: (a, b) => a.data.localeCompare(b.data),
};

interface Vista { procura: string; filtro: FiltroEquipa; /** Sem escolha: o responsável, a equipa por nome e, no fim, os convites. */ ordem: OrdemEquipa | null; pagina: number }
/** O que aparece na lista com a procura, o filtro, a ordem e a página escolhidos. */
export function montarEquipa(todas: LinhaEquipa[], { procura, filtro, ordem, pagina }: Vista) {
  const texto = simples(procura.trim());
  const achadas = todas.filter((l) => simples(`${l.nome} ${l.email ?? ""}`).includes(texto));
  const contagens: Record<FiltroEquipa, number> = { todos: achadas.length, ativo: 0, convidado: 0, suspenso: 0 };
  for (const l of achadas) contagens[l.estado]++;
  const lista = achadas.filter((l) => filtro === "todos" || l.estado === filtro)
    .sort((a, b) => (ordem ? COMPARAR[ordem.por](a, b) * (ordem.desce ? -1 : 1) : grupo(a) - grupo(b)) || COMPARAR.nome(a, b));
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA)), atual = Math.min(pagina, paginas);
  return { linhas: lista.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA), total: lista.length, contagens, pagina: atual, paginas };
}
