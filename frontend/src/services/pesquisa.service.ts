import { comParametros, enviar, pedir } from "@/lib/http";
import type { Filtro, ResultadoPesquisa } from "@/types/mercado.types";

export const obterSugestoes = (q: string, signal?: AbortSignal) => pedir<Filtro[]>(comParametros("/pesquisa/sugestoes", { q }), { signal });
export const pesquisar = (texto: string) => enviar<ResultadoPesquisa>("/pesquisa", { texto });
