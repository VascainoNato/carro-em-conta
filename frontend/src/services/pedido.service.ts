import { comParametros, enviar, pedir, pedirPagina } from "@/lib/http";
import type { FiltroPedidos, MapaPedidos, PedidoAberto, PedidoCliente, RespostaPedido } from "@/types/pedido.types";

const RAIZ = "/loja/solicitacoes", caminho = (id: string) => `${RAIZ}/${encodeURIComponent(id)}`;
export const obterMapaPedidos = (f: FiltroPedidos, signal?: AbortSignal) => pedir<MapaPedidos>(comParametros(`${RAIZ}/mapa`, f), { signal });
export const listarPedidos = (p: FiltroPedidos & { zona: string | null; concelho: string | null; pagina: number; porPagina: number }, signal?: AbortSignal) => pedirPagina<PedidoCliente>(RAIZ, p, signal);
export const obterPedido = (id: string, signal?: AbortSignal) => pedir<PedidoAberto>(caminho(id), { signal });
export const responderPedido = ({ id, estado }: { id: string; estado: RespostaPedido }) => enviar<PedidoAberto>(caminho(id), { estado }, undefined, "PATCH");
export const escolherDistritos = (zonas: string[]) => enviar<{ distritos: string[] }>(`${RAIZ}/distritos`, { zonas }, undefined, "PUT");
/** Aceites e ainda sem consulta: os da própria pessoa ou, para quem gere, os de toda a loja. */
export const listarPorAvaliar = (signal?: AbortSignal) => pedir<PedidoCliente[]>(`${RAIZ}/por-avaliar`, { signal });
export const aceitarPedido = ({ id, responsavel }: { id: string; responsavel: string }) => enviar<PedidoAberto>(`${caminho(id)}/aceitar`, { responsavel });
/** Responde ao cliente com uma simulação. Se o pedido ainda não estava aceite, fica com ele quem a fez. */
export const usarSimulacao = ({ id, consulta }: { id: string; consulta: string }) => enviar<PedidoAberto>(`${caminho(id)}/consulta`, { consulta });
export const atribuirPedido = ({ id, responsavel }: { id: string; responsavel: string }) => enviar<PedidoAberto>(`${caminho(id)}/responsavel`, { responsavel }, undefined, "PUT");
export const desistirPedido = (id: string) => pedir<null>(`${caminho(id)}/desistir`, { method: "POST" });
