import type { FaixaPreco, GrupoPreco, PesosPreco, PontoAno, PontoKm, Proximidade, Veiculo } from './mercado.types.ts';
import type { Operacao } from './simulacao.types.ts';

export interface EntradaAvaliacao {
  operacao: Operacao;
  marca: string;
  /** A null, todos os modelos da marca. */
  modelo: string | null;
  /** A null quando se indica um intervalo. Os km também podem não vir: contam todos. */
  ano: number | null; km: number | null;
  anoMin?: number | null; anoMax?: number | null; kmMin?: number | null; kmMax?: number | null;
  combustivel?: string | null; caixa?: string | null;
  /** Preço pedido (comprar) ou preço em mente (vender). */
  preco: number | null;
  /** No lugar do preço: o que se pretende receber (vender) ou o orçamento (comprar). */
  precoMin?: number | null; precoMax?: number | null;
  /** Só ao comprar: soma-se ao preço pedido. */
  reparacao: number;
  /** Só ordena a lista de carros. As contas usam sempre o país todo. */
  concelho?: string | null;
}
/** Um limite a null é um lado que a pessoa deixou em aberto. */
export interface Criterio { anoMin: number | null; anoMax: number | null; kmMin: number | null; kmMax: number | null }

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
/** O preço de mercado visto pelo intervalo de preço que a pessoa indicou. */
export interface AnaliseIntervalo {
  codigo: CodigoPreco; mensagem: string;
  /** Quanto falta ao mercado para entrar no intervalo: negativo se estiver abaixo do mínimo, positivo se passar o máximo, 0 se couber. */
  diferenca: number;
  /** Quantos dos parecidos têm o preço dentro do intervalo. */
  dentro: number;
}
/** O que vimos de um anúncio, recolha a recolha. */
export interface HistoriaAnuncio {
  fonte: string;
  /** Falso quando saiu do mercado, o que não quer dizer vendido. */
  aVenda: boolean; vistoEm: string;
  dias: number; /** O anúncio já existia na primeira recolha: o número de dias é um mínimo. */ diasMinimo: boolean;
  precoInicial: number; preco: number;
  /** Um por cada dia em que o preço mudou, do mais antigo para o mais recente. */
  precos: { data: string; preco: number }[];
}
export interface PontoModelo { modelo: string; mediana: number; anuncios: number }
/** Outro modelo com um preço de mercado próximo. Não diz nada sobre o tamanho nem a categoria. */
export interface ModeloProximo { marca: string; modelo: string; ano: number; mediana: number; km: number | null; anuncios: number }
export interface PontoLinha { km: number; mediana: number; anuncios: number }
export type NivelBase = 'alta' | 'media' | 'baixa';
/** Só factos dos anúncios, iguais para toda a gente: nunca leva o preço que a pessoa escreveu, porque segue em "só o preço de mercado". */
export interface DetalheAvaliacao {
  minimo: number; maximo: number;
  /** Quantos dos parecidos custam menos do que cada preço. */
  abaixo: { baixo: number; mercado: number; alto: number };
  /** Os carros dos gráficos e dos grupos: anos e km próximos, um pouco mais largo do que os parecidos. */
  vizinhos: { criterio: Criterio; carros: number };
  /** O preço ao longo dos km: cada ponto junta carros com km próximos. Vazia com poucos carros. */
  linha: PontoLinha[];
  pesos: PesosPreco | null;
  /** Vazios quando não há pelo menos dois para comparar. */
  combustiveis: GrupoPreco[]; caixas: GrupoPreco[]; distritos: GrupoPreco[];
  /** Só ao comprar. */
  proximos: ModeloProximo[];
  /** Só ao vender: abaixo do preço de mercado e com menos km do que este carro. */
  concorrentes: { quantos: number; carros: Veiculo[] } | null;
  base: { carros: number; sites: number; recolha: string | null; nivel: NivelBase; explicacao: string };
}
export interface Avaliacao {
  parecidos: number;
  criterio: Criterio;
  /** null quando há tão poucos parecidos que um preço seria um palpite. */
  precos: Precos | null;
  analise: AnalisePreco | null;
  /** Só quando se indica um intervalo de preço. */
  intervalo: AnaliseIntervalo | null;
  /** Só com todos os modelos: os que têm mais carros, do mais barato para o mais caro. */
  porModelo: PontoModelo[];
  /** Só ao vender. */
  venda: { depoisDeNegociar: number; stand: { de: number; ate: number } } | null;
  faixas: FaixaPreco[];
  /** Só anos e faixas de km com carros suficientes. */
  porAno: PontoAno[]; porKm: PontoKm[];
  /** Do mais parecido para o menos. Com concelho: primeiro os do distrito, depois os de fora, do mais perto para o mais longe. */
  veiculos: Veiculo[];
  proximidade: Proximidade | null;
  /** null sem preço de mercado. */
  detalhe: DetalheAvaliacao | null;
  avisos: string[];
  /** Só ao avaliar um anúncio pelo link: o que sabemos dele, ou null se não o temos. */
  anuncio?: HistoriaAnuncio | null;
}
/** "grupo" e "versao" só existem quando o modelo se escolhe em dois passos. "parte": estes anúncios já estão contados na linha do modelo todo. */
export interface ModeloCatalogo { modelo: string; anuncios: number; grupo: string | null; versao: string | null; parte: boolean }
export interface MarcaCatalogo { marca: string; modelos: ModeloCatalogo[] }
