import { enviar, pedir } from "@/lib/http";
import type { Consulta, PedidoConsulta, Vistos } from "@/types/consulta.types";

export const obterConsultas = (signal?: AbortSignal) => pedir<Consulta[]>("/conta/consultas", { signal });
/** O resultado como se viu nesse dia. Null nas consultas de antes de se guardar o resultado inteiro. "tipo" só diz a forma da resposta. */
export const obterVisto = <T extends keyof Vistos>(_tipo: T, id: string) => pedir<{ visto: Vistos[T] | null }>(`/conta/consultas/${id}`).then((c) => c.visto);
export const guardarConsulta = (pedido: PedidoConsulta) => enviar<Consulta>("/conta/consultas", pedido);
export const apagarConsulta = (id: string) => pedir<null>(`/conta/consultas/${id}`, { method: "DELETE" });
export const apagarConsultas = () => pedir<null>("/conta/consultas", { method: "DELETE" });
