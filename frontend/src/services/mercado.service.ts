import { comParametros, enviar, pedir, pedirComMeta } from "@/lib/http";
import type { Evolucao, Filtro, Mercado, MetaMercado, ModeloComparado, Pagina, Resumo, Veiculo } from "@/types/mercado.types";

export async function obterMercado(filtro: Filtro, signal?: AbortSignal): Promise<Mercado> {
  const { dados, meta } = await pedirComMeta<Resumo>(comParametros("/mercado", filtro), { signal });
  return { resumo: dados, meta: meta as unknown as MetaMercado };
}
export const obterEvolucao = (filtro: Filtro, signal?: AbortSignal) => pedir<Evolucao>(comParametros("/mercado/evolucao", filtro), { signal });
export const obterVeiculos = (filtro: Filtro, p: { pagina: number; porPagina: number }, signal?: AbortSignal) =>
  pedir<Pagina<Veiculo>>(comParametros("/mercado/veiculos", { ...filtro, ...p }), { signal });
export const compararModelos = (modelos: Filtro[], signal?: AbortSignal) => enviar<ModeloComparado[]>("/comparacoes", { modelos }, signal);
