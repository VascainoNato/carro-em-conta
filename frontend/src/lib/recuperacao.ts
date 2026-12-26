import type { Etapa } from "@/types/percurso.types";
import type { PassoRecuperacao } from "@/types/recuperacao.types";

export const CAMINHO_PEDIDO = "/recuperar/conta";
const NOMES = { conta: "A conta", caso: "O que aconteceu", enviado: "Enviado" };
const ORDEM = Object.keys(NOMES) as (keyof typeof NOMES)[];

/** Só se volta atrás enquanto o pedido não foi enviado. */
export const montarEtapasRecuperacao = (atual: PassoRecuperacao | "enviado"): Etapa[] => ORDEM.map((id, i) => {
  const estado = i < ORDEM.indexOf(atual) ? "feita" : id === atual ? "atual" : "por-fazer";
  return { id, nome: NOMES[id], estado, href: estado === "feita" && atual !== "enviado" ? CAMINHO_PEDIDO : undefined };
});
