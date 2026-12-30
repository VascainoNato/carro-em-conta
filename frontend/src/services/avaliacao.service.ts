import { enviar, pedir } from "@/lib/http";
import type { Avaliacao, EntradaAvaliacao, MarcaCatalogo } from "@/types/avaliacao.types";

export const obterCatalogo = (signal?: AbortSignal) => pedir<MarcaCatalogo[]>("/catalogo", { signal });
/** "anuncio" é o link do que se está a avaliar: não conta para o preço de mercado. */
export const avaliar = (entrada: EntradaAvaliacao, anuncio?: string) => enviar<Avaliacao>("/avaliacoes", { ...entrada, ...(anuncio && { anuncio }) });
