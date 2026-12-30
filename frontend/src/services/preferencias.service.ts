import { enviar, pedir } from "@/lib/http";
import type { Preferencias } from "@/types/stands.types";

export const obterPreferencias = (signal?: AbortSignal) => pedir<Preferencias>("/conta/preferencias", { signal });
export const mudarPreferencias = (p: Partial<Preferencias>) => enviar<Preferencias>("/conta/preferencias", p, undefined, "PATCH");
