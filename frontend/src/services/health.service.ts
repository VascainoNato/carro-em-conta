import { pedir } from "@/lib/http";
import type { Health } from "@/types/health.types";

export const obterHealth = (signal?: AbortSignal) => pedir<Health>("/health", { signal });
