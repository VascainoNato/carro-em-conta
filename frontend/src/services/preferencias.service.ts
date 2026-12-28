import { enviar, pedir } from "@/lib/http";
import type { Preferencias, StandsDaZona } from "@/types/stands.types";

const caminho = (consulta: string) => `/conta/consultas/${encodeURIComponent(consulta)}/stands`;
export const obterPreferencias = (signal?: AbortSignal) => pedir<Preferencias>("/conta/preferencias", { signal });
export const mudarPreferencias = (p: Partial<Preferencias>) => enviar<Preferencias>("/conta/preferencias", p, undefined, "PATCH");
/** Os stands são escolhidos na API. Sem nenhum, não há nada a mostrar. */
export const obterStands = (consulta: string, signal?: AbortSignal) => pedir<StandsDaZona>(caminho(consulta), { signal });
export const enviarAStands = (consulta: string, stands: string[]) => enviar<StandsDaZona>(caminho(consulta), { stands });
