import { enviar, pedir } from "@/lib/http";
import type { AcessosConsulta, Consulta, ConsultaCancelada, PedidoConsulta, Vistos } from "@/types/consulta.types";

export const obterConsultas = (signal?: AbortSignal) => pedir<Consulta[]>("/conta/consultas", { signal });
/** O resultado como se viu nesse dia. Null nas consultas de antes de se guardar o resultado inteiro. "tipo" só diz a forma da resposta. */
export const obterVisto = <T extends keyof Vistos>(_tipo: T, id: string) => pedir<{ visto: Vistos[T] | null }>(`/conta/consultas/${id}`).then((c) => c.visto);
/** Uma que não está na lista da pessoa: de um colega que a partilhou no chat ou, para o lojista, da equipa. */
export const obterConsulta = (id: string, signal?: AbortSignal) => pedir<Consulta>(`/conta/consultas/${id}`, { signal });
export const guardarConsulta = (pedido: PedidoConsulta) => enviar<Consulta>("/conta/consultas", pedido);
export const marcarPartilhada = (id: string) => pedir<Consulta>(`/conta/consultas/${id}/partilha`, { method: "POST" });
export const obterPorNumero = (numero: string, signal?: AbortSignal) => pedir<Consulta>(`/conta/consultas/numero/${encodeURIComponent(numero)}`, { signal });
export const obterCanceladas = (signal?: AbortSignal) => pedir<ConsultaCancelada[]>("/conta/consultas?estado=canceladas", { signal });
/** Deixa de abrir para toda a gente, mas fica guardada. */
export const cancelarConsulta = (id: string) => pedir<null>(`/conta/consultas/${id}`, { method: "DELETE" });
export const reativarConsulta = (id: string) => pedir<Consulta>(`/conta/consultas/${id}/reativar`, { method: "POST" });
/** Vazio volta ao nome do carro. */
export const renomearConsulta = (id: string, nome: string) => enviar<Consulta>(`/conta/consultas/${id}`, { nome }, undefined, "PATCH");
export const obterAcessos = (id: string, signal?: AbortSignal) => pedir<AcessosConsulta>(`/conta/consultas/${id}/acessos`, { signal });
/** Apaga as mensagens com a consulta nessa conversa, e os PDF delas. */
export const retirarAcesso = (id: string, conversa: string) => pedir<null>(`/conta/consultas/${id}/acessos/${conversa}`, { method: "DELETE" });
