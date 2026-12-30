import { comParametros, enviar, pedir, pedirComMeta } from "@/lib/http";
import type { DiasParado, EnvioStock, OrdemGaragem, PaginaGaragem, PedidoViatura, ResumoGaragem, Viatura, ViaturaAberta } from "@/types/garagem.types";
import type { PedidoLembretes } from "@/types/lembrete.types";

const caminho = (id: string) => `/garagem/${encodeURIComponent(id)}`;
/** A garagem de uma loja é a mesma para toda a equipa. As contas vêm feitas da API. */
export async function obterGaragem(p: { dias: DiasParado; ordem: OrdemGaragem; pagina: number; porPagina: number }, signal?: AbortSignal): Promise<PaginaGaragem> {
  const { dados, meta } = await pedirComMeta<Viatura[]>(comParametros("/garagem", p), { signal });
  const { total, paginas, resumo } = meta as { total: number; paginas: number; resumo: ResumoGaragem };
  return { itens: dados, total, paginas, resumo };
}
export const obterViatura = (id: string, signal?: AbortSignal) => pedir<ViaturaAberta>(caminho(id), { signal });
export const juntarViatura = (v: PedidoViatura) => enviar<ViaturaAberta>("/garagem", v);
export const mudarViatura = (id: string, v: PedidoViatura) => enviar<ViaturaAberta>(caminho(id), v, undefined, "PUT");
/** Avisar de subidas e descidas do mercado. */
export const mudarTendencia = ({ id, ligada }: { id: string; ligada: boolean }) => enviar<ViaturaAberta>(`${caminho(id)}/tendencia`, { ligada }, undefined, "PUT");
/** Responde com o carro e os próximos prazos já calculados. */
export const guardarLembretes = ({ id, ...pedido }: PedidoLembretes & { id: string }) => enviar<ViaturaAberta>(`${caminho(id)}/lembretes`, pedido, undefined, "PUT");
export const tirarViatura = (id: string) => pedir<null>(caminho(id), { method: "DELETE" });
/** Se a consulta já lá estiver, responde com o carro que existe. */
export const guardarConsulta = (consulta: string) => enviar<ViaturaAberta>("/garagem/consultas", { consulta });
export const obterEnvios = (signal?: AbortSignal) => pedir<EnvioStock[]>("/garagem/stock", { signal });
/** Responde com todos os envios, o novo em primeiro. */
export const enviarStock = (ficheiro: File) =>
  pedir<EnvioStock[]>(comParametros("/garagem/stock", { nome: ficheiro.name }), { method: "POST", headers: { "content-type": "application/octet-stream" }, body: ficheiro });
