import { comParametros, enviar, pedir, pedirComMeta } from "@/lib/http";
import type { Conta } from "@/types/conta.types";
import type { AceitarConvite, ConsultaLoja, Convite, ConviteAberto, Equipa, PaginaConsultasLoja } from "@/types/loja.types";

export const obterEquipa = (signal?: AbortSignal) => pedir<Equipa>("/loja/colaboradores", { signal });
export const convidar = (email: string) => enviar<Convite>("/loja/convites", { email });
export const cancelarConvite = (id: string) => pedir<null>(`/loja/convites/${encodeURIComponent(id)}`, { method: "DELETE" });
export const mudarAcesso = (id: string, ativo: boolean) => enviar<null>(`/loja/colaboradores/${encodeURIComponent(id)}/acesso`, { ativo }, undefined, "PUT");
export async function obterConsultasLoja(colaborador: string, pagina: number, signal?: AbortSignal): Promise<PaginaConsultasLoja> {
  const { dados, meta } = await pedirComMeta<ConsultaLoja[]>(comParametros("/loja/consultas", { colaborador, pagina }), { signal });
  return { consultas: dados, total: Number(meta?.total ?? 0), pagina, paginas: Number(meta?.paginas ?? 1) };
}
/** O token vai no corpo, para não ficar nos registos do servidor. */
export const verConvite = (token: string, signal?: AbortSignal) => enviar<ConviteAberto>("/convites/ver", { token }, signal);
/** Cria a conta e abre logo a sessão: o link do email já prova quem é. */
export const aceitarConvite = (pedido: AceitarConvite) => enviar<Conta>("/convites/aceitar", pedido);
