import { enviarAoSite } from "@/lib/http";
import type { Partilha, PedidoPartilha } from "@/types/partilha.types";

export async function criarPartilha(pedido: PedidoPartilha, signal?: AbortSignal): Promise<Pick<Partilha, "codigo" | "expiraEm">> {
  return (await (await enviarAoSite("/partilha", { pedido }, signal)).json()).dados;
}

export async function criarPdf(corpo: { pedido: PedidoPartilha } | { codigo: string }): Promise<{ nome: string; ficheiro: Blob }> {
  const r = await enviarAoSite("/pdf", corpo);
  return { nome: r.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "quantocusta.pdf", ficheiro: await r.blob() };
}
