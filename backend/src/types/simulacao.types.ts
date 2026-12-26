export type Perfil = 'lojista' | 'particular';
export type Operacao = 'comprar' | 'vender';

export interface EntradaSimulacao {
  perfil: Perfil;
  operacao: Operacao;
  /** A: mediana anunciada, ou o valor que o utilizador pôs no lugar dela. */
  mediana: number;
  /** G: quanto quer ganhar, poupar ou receber. */
  objetivo: number;
  /** R: reparação ou gastos. */
  reparacao: number;
  /** P: preço pedido (ao comprar) ou preço pago (lojista a vender). */
  preco: number | null;
  /** d: desconto de negociação, entre 0 e 1. */
  desconto: number;
  /** Só conta para o lojista. */
  iva: boolean;
}

export type CodigoVeredicto =
  | 'compensa' | 'so-se-baixar' | 'acima-do-limite'
  | 'cabe-no-mercado' | 'apertado' | 'dificil';

export interface Veredicto { codigo: CodigoVeredicto; mensagem: string }

export interface LinhaConta { rotulo: string; valor: number; tipo: 'parcela' | 'resultado' }

export interface Simulacao {
  /** Máximo a pagar, ao comprar. Preço a anunciar, ao vender. */
  valor: number;
  rotulo: string;
  /** Lucro ou valor recebido. null quando falta o preço para o calcular. */
  ganho: { rotulo: string; valor: number } | null;
  /** null ao comprar sem indicar o preço pedido. */
  veredicto: Veredicto | null;
  contas: LinhaConta[];
  /** Estimativa de venda a um stand, só para o particular que vende. */
  vendaAStand: { de: number; ate: number } | null;
  avisos: string[];
}
