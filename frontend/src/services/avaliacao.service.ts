import { enviar, pedir } from "@/lib/http";
import type { Avaliacao, EntradaAvaliacao, MarcaCatalogo } from "@/types/avaliacao.types";

export const obterCatalogo = (signal?: AbortSignal) => pedir<MarcaCatalogo[]>("/catalogo", { signal });
export const avaliar = (entrada: EntradaAvaliacao) => enviar<Avaliacao>("/avaliacoes", entrada);
