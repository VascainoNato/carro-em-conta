export type Perfil = "lojista" | "particular";
export type Operacao = "comprar" | "vender";
export type Cenario = `${Perfil}-${Operacao}`;

/** "percentagem" é sobre o custo: o que se paga pelo carro mais as reparações e despesas. "percentagem-venda" é sobre o preço a que se vende. */
export type UnidadeObjetivo = "percentagem" | "percentagem-venda" | "euros";

export interface EntradaSimulacao {
  perfil: Perfil; operacao: Operacao; mediana: number; objetivo: number; reparacao: number;
  preco: number | null; iva: boolean;
  /** Sem valor, são euros, como nas consultas antigas. */
  objetivoEm?: UnidadeObjetivo;
  /** Sem valor, a API usa o desconto habitual. */
  desconto?: number;
}
export type CodigoVeredicto = "compensa" | "so-se-baixar" | "acima-do-limite" | "cabe-no-mercado" | "apertado" | "dificil";

export interface Simulacao {
  valor: number; rotulo: string;
  ganho: { rotulo: string; valor: number } | null;
  veredicto: { codigo: CodigoVeredicto; mensagem: string } | null;
  contas: { rotulo: string; valor: number; tipo: "parcela" | "resultado" }[];
  /** Não vem nas consultas guardadas antes de existir. */
  lucro?: { valor: number; doCusto: number; daVenda: number } | null;
  vendaAStand: { de: number; ate: number } | null;
  /** Só para o lojista. "abaixo" é uma parte do preço de mercado: 0,05 são 5%. Não vem nas consultas antigas. */
  cenarios?: { custo: number; comMaximo: boolean; vendas: { abaixo: number; venda: number; lucro: number }[]; semLucro: number } | null;
  avisos: string[];
}
