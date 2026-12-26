import { enviar } from "@/lib/http";
import type { EntradaSimulacao, Simulacao } from "@/types/simulacao.types";

export const simular = (entrada: EntradaSimulacao, signal?: AbortSignal) => enviar<Simulacao>("/simulacoes", entrada, signal);
