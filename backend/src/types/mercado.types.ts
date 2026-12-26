export interface FiltroMercado {
  marca: string;
  /** "serie 3" conta todas as versões; "serie 3 320d" só uma. */
  modelo: string;
  /** Sem ano, junta todos os anos. */
  ano?: number | null;
  kmMin?: number | null; kmMax?: number | null;
  combustivel?: string | null; caixa?: string | null;
  /** Motorização, completa ou só a cilindrada: "1.5 dci" ou "1.5". */
  versao?: string | null;
}

export interface PrecosMercado {
  anuncios: number; mediana: number | null; de: number | null; ate: number | null; baixaram: number;
  /** Todos os preços, do mais baixo para o mais alto. */
  precos: number[];
}
export interface SaidasMercado { saidas: number; dias: number | null }

export type QualidadeDados = 'sem-dados' | 'poucos-dados' | 'suficiente';

/** De "de" (incluído) até "ate" (excluído). null: daí para cima. */
export interface FaixaPreco { de: number; ate: number | null; quantos: number }

export interface ResumoMercado {
  anuncios: number; mediana: number | null; de: number | null; ate: number | null;
  baixaram: number; percentagemBaixaram: number | null;
  saidasDoMercado: number;
  /** null enquanto não houver saídas suficientes: o site mostra "a recolher dados". */
  diasAteSair: number | null;
  /** Quantos carros há em cada faixa de preço. */
  faixas: FaixaPreco[];
}
export interface MetaMercado { qualidade: QualidadeDados; ultimaRecolha: string | null; todosOsAnos: boolean }

export interface PontoDia { data: string; mediana: number; anuncios: number }
export interface PontoAno { ano: number; mediana: number; anuncios: number }
export interface PontoKm { de: number; ate: number | null; mediana: number; anuncios: number }
export interface Evolucao {
  /** null enquanto não houver dias suficientes. */
  porDia: PontoDia[] | null;
  porAno: PontoAno[]; porKm: PontoKm[];
}

export interface VeiculoBruto {
  id: string; modelo: string; variante: string | null; versao: string | null; ano: number | null; km: number | null; combustivel: string | null; caixa: string | null;
  preco: number; preco_inicial: number; dias: number; desde_o_inicio: boolean; fonte: string; url: string; total: number;
  distrito: string | null;
}
export interface Veiculo {
  id: string;
  /** A versão e a motorização, o que se souber: "320d 2.0". */
  versao: string | null; ano: number | null; km: number | null; combustivel: string | null; caixa: string | null;
  preco: number; baixou: number; diasAnunciado: number;
  /** O anúncio já existia na primeira recolha: o número de dias é um mínimo. */
  diasMinimo: boolean;
  fonte: string; url: string;
  /** Um dos 18 distritos, "Madeira" ou "Açores". null quando o anúncio não o diz. */
  distrito: string | null;
  /** Em linha reta, do concelho da pessoa ao centro do distrito do carro. 0 no próprio distrito; null sem concelho ou sem distrito. */
  distanciaKm: number | null;
}
export interface DistanciaDistrito { distrito: string; km: number }
/** Quantos carros há em cada grupo, contando todas as páginas. */
export interface Proximidade { distrito: string; noDistrito: number; fora: number; semDistrito: number }
export interface PaginaVeiculos extends Pagina<Veiculo> {
  /** null quando não se indica o concelho. */
  proximidade: Proximidade | null;
}
export interface Pagina<T> { itens: T[]; total: number; pagina: number; paginas: number }

export interface ModeloComparado {
  filtro: FiltroMercado; resumo: ResumoMercado; meta: MetaMercado; porAno: PontoAno[];
  /** Diferença média de preço entre um ano e o anterior. */
  diferencaPorAno: number | null;
}
