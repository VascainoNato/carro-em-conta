import type { Opcao } from "@/types/ecra.types";

/** Junta as opções seguidas do mesmo grupo. As que não têm grupo ficam num sem nome. */
export function agrupar<T extends string>(opcoes: Opcao<T>[]): { nome: string | null; opcoes: Opcao<T>[] }[] {
  const grupos: { nome: string | null; opcoes: Opcao<T>[] }[] = [];
  for (const o of opcoes) {
    const nome = o.grupo ?? null, ultimo = grupos.at(-1);
    if (ultimo?.nome === nome) ultimo.opcoes.push(o); else grupos.push({ nome, opcoes: [o] });
  }
  return grupos;
}
