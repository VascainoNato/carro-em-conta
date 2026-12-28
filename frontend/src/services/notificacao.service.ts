import { enviar, pedir, pedirComMeta } from "@/lib/http";
import type { Notificacao, Sino } from "@/types/notificacao.types";

export async function obterNotificacoes(signal?: AbortSignal): Promise<Sino> {
  const { dados, meta } = await pedirComMeta<Notificacao[]>("/notificacoes", { signal });
  return { avisos: dados, porLer: Number(meta?.porLer ?? 0) };
}
/** Até à que se viu: as que chegaram entretanto ficam por ler. */
export const marcarLidas = (ate: number) => enviar<null>("/notificacoes/lidas", { ate }, undefined, "PUT");
export const eliminarNotificacao = (id: number) => pedir<null>(`/notificacoes/${id}`, { method: "DELETE" });
/** Todas até à que se viu, também as que já não cabem na lista. */
export const limparNotificacoes = (ate: number) => pedir<null>(`/notificacoes?ate=${ate}`, { method: "DELETE" });
