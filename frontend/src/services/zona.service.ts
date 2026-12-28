import { comParametros, enviar, pedir } from "@/lib/http";
import type { AvisoAberto, AvisoMercado, FiltroZona, Janela, MercadoZona, PedidoAviso, Zona } from "@/types/zona.types";

const caminho = (id: string) => `/zona/avisos/${encodeURIComponent(id)}`;
/** As contas são refeitas no fim de cada recolha. */
export const obterZona = (p: { zona: Zona; dias: Janela } & FiltroZona, signal?: AbortSignal) => pedir<MercadoZona>(comParametros("/zona", p), { signal });
export const obterAvisos = (signal?: AbortSignal) => pedir<AvisoMercado[]>("/zona/avisos", { signal });
export const abrirAviso = (id: string, signal?: AbortSignal) => pedir<AvisoAberto>(caminho(id), { signal });
/** Criar e eliminar respondem com a lista toda. */
export const criarAviso = (p: PedidoAviso) => enviar<AvisoMercado[]>("/zona/avisos", p);
export const eliminarAviso = (id: string) => pedir<AvisoMercado[]>(caminho(id), { method: "DELETE" });
