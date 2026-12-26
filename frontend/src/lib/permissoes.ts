import type { Conta, Permissao } from "@/types/conta.types";
import type { Perfil } from "@/types/simulacao.types";

/** Para escolher o que se mostra. Quem recusa mesmo é a API. */
export const pode = (conta: Conta | null | undefined, permissao: Permissao): boolean => conta?.permissoes?.includes(permissao) ?? false;

/** O vendedor de uma loja faz as contas como profissional. */
export const perfilDe = (conta: Pick<Conta, "tipo"> | null | undefined): Perfil => (!conta || conta.tipo === "particular" ? "particular" : "lojista");
