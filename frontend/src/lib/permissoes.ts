import type { Conta, Permissao } from "@/types/conta.types";
import type { Perfil } from "@/types/simulacao.types";

/** Para escolher o que se mostra. Quem recusa mesmo é a API. */
export const pode = (conta: Conta | null | undefined, permissao: Permissao): boolean => conta?.permissoes?.includes(permissao) ?? false;

/** Entrou numa loja por convite: não é o dono dela. */
export const daEquipa = (conta: Pick<Conta, "tipo"> | null | undefined): boolean => conta?.tipo === "vendedor" || conta?.tipo === "gerente";

/** A equipa de uma loja faz as contas como profissional. */
export const perfilDe = (conta: Pick<Conta, "tipo"> | null | undefined): Perfil => (!conta || conta.tipo === "particular" ? "particular" : "lojista");
