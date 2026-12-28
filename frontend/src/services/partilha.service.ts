import { enviarAoSite, pedir, pedirPagina } from "@/lib/http";
import type { CorpoPdf, LinkCriado, Partilha, PedidoPartilha } from "@/types/partilha.types";

export async function criarPartilha(pedido: PedidoPartilha, signal?: AbortSignal): Promise<Pick<Partilha, "codigo" | "expiraEm">> {
  return (await (await enviarAoSite("/partilha", { pedido }, signal)).json()).dados;
}

export async function criarPdf(corpo: CorpoPdf): Promise<{ nome: string; ficheiro: Blob }> {
  const r = await enviarAoSite("/pdf", corpo);
  return { nome: r.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "tabelauto.pdf", ficheiro: await r.blob() };
}

export const obterLinks = (p: { pagina: number; porPagina: number }, signal?: AbortSignal) => pedirPagina<LinkCriado>("/conta/partilhas", p, signal);
export const revogarLink = (id: string) => pedir<null>(`/conta/partilhas/${encodeURIComponent(id)}`, { method: "DELETE" });
