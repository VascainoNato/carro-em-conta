import { comParametros, enviar, pedir, pedirPagina } from "@/lib/http";
import type { Conta, FuncaoEquipa } from "@/types/conta.types";
import type { Desempenho } from "@/types/desempenho.types";
import type { AceitarConvite, ConsultaLoja, Convite, ConviteAberto, Equipa } from "@/types/loja.types";

export const obterEquipa = (signal?: AbortSignal) => pedir<Equipa>("/loja/colaboradores", { signal });
export const convidar = (convite: { email: string; funcao: FuncaoEquipa }) => enviar<Convite>("/loja/convites", convite);
export const cancelarConvite = (id: string) => pedir<null>(`/loja/convites/${encodeURIComponent(id)}`, { method: "DELETE" });
export const mudarAcesso = (id: string, ativo: boolean) => enviar<null>(`/loja/colaboradores/${encodeURIComponent(id)}/acesso`, { ativo }, undefined, "PUT");
export const mudarFuncao = (id: string, funcao: FuncaoEquipa) => enviar<null>(`/loja/colaboradores/${encodeURIComponent(id)}/funcao`, { funcao }, undefined, "PUT");
/** Sem valor, a pessoa deixa de ter limite. */
export const mudarLimite = (id: string, limite: number | null) => enviar<null>(`/loja/colaboradores/${encodeURIComponent(id)}/limite`, { limite }, undefined, "PUT");
export const obterConsultasLoja = (p: { colaborador: string; pagina: number; porPagina: number }, signal?: AbortSignal) => pedirPagina<ConsultaLoja>("/loja/consultas", p, signal);
/** O token vai no corpo, para não ficar nos registos do servidor. */
export const verConvite = (token: string, signal?: AbortSignal) => enviar<ConviteAberto>("/convites/ver", { token }, signal);
/** Cria a conta e abre logo a sessão: o link do email já prova quem é. */
export const aceitarConvite = (pedido: AceitarConvite) => enviar<Conta>("/convites/aceitar", pedido);
export const obterDesempenho = (p: { pessoa: string; dias: number }, signal?: AbortSignal) => pedir<Desempenho>(comParametros("/loja/desempenho", p), { signal });
