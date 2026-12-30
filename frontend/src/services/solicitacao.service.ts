import { comParametros, enviar, pedir, pedirPagina } from "@/lib/http";
import type { EstadoSolicitacao, FiltroQuadroPedidos, FiltroSolicitacoes, NovaSolicitacao, OpcoesSolicitacao, QuadroPedidos, RespostaCliente, Solicitacao } from "@/types/solicitacao.types";

const caminho = (id: string) => `/solicitacoes/${encodeURIComponent(id)}`;
/** Se se pode pedir propostas para esta consulta, e o pedido que já lá estiver. */
export const obterOpcoes = (consulta: string, signal?: AbortSignal) => pedir<OpcoesSolicitacao>(comParametros("/solicitacoes/opcoes", { consulta }), { signal });
/** A quantos stands chegaria hoje. Null é Portugal inteiro. */
export const obterAlcance = (zonas: string[] | null, signal?: AbortSignal) => pedir<{ stands: number }>(comParametros("/solicitacoes/alcance", { zonas: zonas?.join(",") }), { signal });
export const listarSolicitacoes = (p: FiltroSolicitacoes & { pagina: number; porPagina: number }, signal?: AbortSignal) => pedirPagina<Solicitacao>("/solicitacoes", p, signal);
/** Só se chama depois de a pessoa confirmar. */
export const pedirPropostas = (p: NovaSolicitacao) => enviar<Solicitacao>("/solicitacoes", { ...p, confirmo: true });
export const mudarSolicitacao = ({ id, estado }: { id: string; estado: EstadoSolicitacao }) => enviar<Solicitacao>(caminho(id), { estado }, undefined, "PATCH");
export const obterQuadroPedidos = (f: FiltroQuadroPedidos, signal?: AbortSignal) => pedir<QuadroPedidos>(comParametros("/solicitacoes/quadro", { ...f }), { signal });
export const responderAoStand = ({ solicitacao, atendimento, resposta, mensagem = null }: { solicitacao: string; atendimento: string; resposta: RespostaCliente; /** Ao falar: a primeira mensagem para o stand. */ mensagem?: string | null }) => enviar<Solicitacao>(`${caminho(solicitacao)}/respostas`, { atendimento, resposta, mensagem });
export const manterSolicitacao = (id: string) => enviar<Solicitacao>(`${caminho(id)}/manter`, {});
