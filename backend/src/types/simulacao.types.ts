export type Perfil = 'lojista' | 'particular';
export type Operacao = 'comprar' | 'vender';

/** Em que se escreve o lucro. "percentagem" é sobre o custo: o que se paga pelo carro mais as reparações e despesas. "percentagem-venda" é sobre o preço a que se vende, já com a negociação. */
export type UnidadeObjetivo = 'euros' | 'percentagem' | 'percentagem-venda';

export interface EntradaSimulacao {
  perfil: Perfil;
  operacao: Operacao;
  /** A: mediana anunciada, ou o valor que o utilizador pôs no lugar dela. */
  mediana: number;
  /** G: quanto quer ganhar, poupar ou receber. */
  objetivo: number;
  /** Sem valor, são euros. As percentagens são só para o lojista: 15 são 15%. */
  objetivoEm?: UnidadeObjetivo | undefined;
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
  /** Só para o lojista: o lucro pretendido, em euros e em percentagem do custo e do preço de venda. null se nenhum preço o permitir. */
  lucro: { valor: number; doCusto: number; daVenda: number } | null;
  /** Estimativa de venda a um stand, só para o particular que vende. */
  vendaAStand: { de: number; ate: number } | null;
  /** Só para o lojista: o lucro se vender ao preço de mercado, e um pouco abaixo. "custo" é o preço pedido ou pago ou, sem ele, o máximo a pagar. */
  cenarios: { custo: number; comMaximo: boolean; vendas: { abaixo: number; venda: number; lucro: number }[]; /** O preço de venda em que o lucro é zero. */ semLucro: number } | null;
  avisos: string[];
}
