import { comParametros, enviar, pedir, pedirComMeta, pedirPagina } from "@/lib/http";
import type { AcessosConsulta, Consulta, ConsultaCancelada, EstadoConsulta, FiltrosAvancados, Interesse, NovaConsulta, ResumoConsultas, TipoConsulta, Vistos } from "@/types/consulta.types";

export interface PedidoLista extends FiltrosAvancados { tipo?: TipoConsulta; ver?: EstadoConsulta; pagina: number; porPagina: number }
export const obterConsultas = (p: PedidoLista, signal?: AbortSignal) => pedirPagina<Consulta>("/conta/consultas", p, signal);
export const obterCanceladas = (p: { pagina: number; porPagina: number }, signal?: AbortSignal) => pedirPagina<ConsultaCancelada>("/conta/consultas", { estado: "canceladas", ...p }, signal);
/** Com filtros, as contagens são só das consultas que os cumprem. */
export const obterResumo = (filtros: FiltrosAvancados = {}, signal?: AbortSignal) => pedir<ResumoConsultas>(comParametros("/conta/consultas/resumo", filtros), { signal });
/** Sem texto, dá as últimas. A API devolve no máximo 20 e diz quantas são ao todo. */
export const procurarConsultas = (q: string, signal?: AbortSignal) => pedirPagina<Consulta>("/conta/consultas/pesquisa", { q }, signal);
/** O resultado como se viu nesse dia. Null nas consultas de antes de se guardar o resultado inteiro. "tipo" só diz a forma da resposta. */
export const obterVisto = <T extends keyof Vistos>(_tipo: T, id: string) => pedir<{ visto: Vistos[T] | null }>(`/conta/consultas/${id}`).then((c) => c.visto);
/** Da própria pessoa, de um colega que a partilhou no chat ou, para o lojista, da equipa. "propria" diz qual dos casos é. */
export async function obterConsulta(id: string, signal?: AbortSignal): Promise<{ consulta: Consulta; propria: boolean }> {
  const { dados, meta } = await pedirComMeta<Consulta>(`/conta/consultas/${id}`, { signal });
  return { consulta: dados, propria: meta?.propria === true };
}
export const guardarConsulta = (pedido: NovaConsulta) => enviar<Consulta>("/conta/consultas", pedido);
/** Sem sessão: fica à espera de quem a fez criar conta ou entrar, neste browser. */
export const guardarPendente = (pedido: NovaConsulta) => enviar<null>("/consultas-pendentes", pedido);
/** Já com sessão. Null se não havia nenhuma à espera. */
export const abrirPendente = () => pedir<Consulta | null>("/consultas-pendentes/abrir", { method: "POST" });
export const mudarInteresse = (id: string, interesse: Interesse) => enviar<Consulta>(`/conta/consultas/${id}/interesse`, interesse, undefined, "PUT");
export const marcarPartilhada = (id: string) => pedir<Consulta>(`/conta/consultas/${id}/partilha`, { method: "POST" });
export const obterPorNumero = (numero: string, signal?: AbortSignal) => pedir<Consulta>(`/conta/consultas/numero/${encodeURIComponent(numero)}`, { signal });
/** Deixa de abrir para toda a gente, mas fica guardada. */
export const cancelarConsulta = (id: string) => pedir<null>(`/conta/consultas/${id}`, { method: "DELETE" });
export const reativarConsulta = (id: string) => pedir<Consulta>(`/conta/consultas/${id}/reativar`, { method: "POST" });
/** Vazio volta ao nome do carro. */
export const renomearConsulta = (id: string, nome: string) => enviar<Consulta>(`/conta/consultas/${id}`, { nome }, undefined, "PATCH");
export const obterAcessos = (id: string, signal?: AbortSignal) => pedir<AcessosConsulta>(`/conta/consultas/${id}/acessos`, { signal });
/** Apaga as mensagens com a consulta nessa conversa, e os PDF delas. */
export const retirarAcesso = (id: string, conversa: string) => pedir<null>(`/conta/consultas/${id}/acessos/${conversa}`, { method: "DELETE" });
