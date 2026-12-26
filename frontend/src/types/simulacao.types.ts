export type Perfil = "lojista" | "particular";
export type Operacao = "comprar" | "vender";
export type Cenario = `${Perfil}-${Operacao}`;

export interface EntradaSimulacao {
  perfil: Perfil; operacao: Operacao; mediana: number; objetivo: number; reparacao: number;
  preco: number | null; iva: boolean;
  /** Sem valor, a API usa o desconto habitual. */
  desconto?: number;
}
export type CodigoVeredicto = "compensa" | "so-se-baixar" | "acima-do-limite" | "cabe-no-mercado" | "apertado" | "dificil";

export interface Simulacao {
  valor: number; rotulo: string;
  ganho: { rotulo: string; valor: number } | null;
  veredicto: { codigo: CodigoVeredicto; mensagem: string } | null;
  contas: { rotulo: string; valor: number; tipo: "parcela" | "resultado" }[];
  vendaAStand: { de: number; ate: number } | null;
  avisos: string[];
}
