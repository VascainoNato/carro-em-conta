import type { TipoConsulta } from "@/types/consulta.types";

/** O nome de cada tipo de consulta, igual no resultado, nas listas e no quadro. As cores estão em lib/cores.ts. */
export const NOMES_FERRAMENTA: Record<TipoConsulta, { nome: string; um: string; varios: string; /** Por cima do resultado. */ resultado: string }> = {
  comprar: { nome: "Compra", um: "compra", varios: "compras", resultado: "Resultado da compra" }, vender: { nome: "Venda", um: "venda", varios: "vendas", resultado: "Resultado da venda" },
  comparar: { nome: "Comparação", um: "comparação", varios: "comparações", resultado: "Resultado da comparação" }, calculadora: { nome: "Calculadora", um: "cálculo", varios: "cálculos", resultado: "Resultado da calculadora" },
  anuncio: { nome: "Anúncio", um: "anúncio", varios: "anúncios", resultado: "Resultado do anúncio" },
};
