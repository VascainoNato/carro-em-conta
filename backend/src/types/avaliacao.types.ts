import type { FaixaPreco, PontoAno, PontoKm, Proximidade, Veiculo } from './mercado.types.ts';
import type { Operacao } from './simulacao.types.ts';

export interface EntradaAvaliacao {
  operacao: Operacao;
  marca: string; modelo: string; ano: number; km: number;
  combustivel?: string | null; caixa?: string | null;
  /** Preço pedido (comprar) ou preço em mente (vender). */
  preco: number | null;
  /** Só ao comprar: soma-se ao preço pedido. */
  reparacao: number;
  /** Só ordena a lista de carros. As contas usam sempre o país todo. */
  concelho?: string | null;
}
export interface Criterio { anoMin: number; anoMax: number; kmMin: number; kmMax: number }

export interface Precos {
  /** Um quarto dos parecidos custa menos do que "baixo", metade menos do que "mercado", três quartos menos do que "alto". */
  baixo: number; mercado: number; alto: number; media: number;
}
export type CodigoPreco = 'bom-preco' | 'preco-normal' | 'caro' | 'cabe-no-mercado' | 'apertado' | 'dificil';

export interface AnalisePreco {
  /** Preço indicado, já com as reparações. */
  total: number;
  /** Positivo quando está acima do preço do mercado. */
  diferenca: number;
  codigo: CodigoPreco; mensagem: string;
  /** Quantos dos parecidos custam menos. */
  maisBaratos: number;
}
export interface Avaliacao {
  parecidos: number;
  criterio: Criterio;
  /** null quando há tão poucos parecidos que um preço seria um palpite. */
  precos: Precos | null;
  analise: AnalisePreco | null;
  /** Só ao vender. */
  venda: { depoisDeNegociar: number; stand: { de: number; ate: number } } | null;
  faixas: FaixaPreco[];
  /** Só anos e faixas de km com carros suficientes. */
  porAno: PontoAno[]; porKm: PontoKm[];
  /** Do mais parecido para o menos. Com concelho: primeiro os do distrito, depois os de fora, do mais perto para o mais longe. */
  veiculos: Veiculo[];
  proximidade: Proximidade | null;
  avisos: string[];
}
/** "grupo" e "versao" só existem quando o modelo se escolhe em dois passos. "parte": estes anúncios já estão contados na linha do modelo todo. */
export interface ModeloCatalogo { modelo: string; anuncios: number; grupo: string | null; versao: string | null; parte: boolean }
export interface MarcaCatalogo { marca: string; modelos: ModeloCatalogo[] }
