import { enviarAoSite, pedir } from "@/lib/http";
import type { LinkCriado, Partilha, PedidoPartilha } from "@/types/partilha.types";

export async function criarPartilha(pedido: PedidoPartilha, signal?: AbortSignal): Promise<Pick<Partilha, "codigo" | "expiraEm">> {
  return (await (await enviarAoSite("/partilha", { pedido }, signal)).json()).dados;
}

export async function criarPdf(corpo: { pedido: PedidoPartilha } | { codigo: string }): Promise<{ nome: string; ficheiro: Blob }> {
  const r = await enviarAoSite("/pdf", corpo);
  return { nome: r.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "carroemconta.pdf", ficheiro: await r.blob() };
}

export const obterLinks = (signal?: AbortSignal) => pedir<LinkCriado[]>("/conta/partilhas", { signal });
export const revogarLink = (id: string) => pedir<null>(`/conta/partilhas/${encodeURIComponent(id)}`, { method: "DELETE" });
