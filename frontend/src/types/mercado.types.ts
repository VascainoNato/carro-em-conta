export interface Filtro {
  marca: string; modelo: string;
  ano?: number | null; kmMin?: number | null; kmMax?: number | null;
  combustivel?: string | null; caixa?: string | null; versao?: string | null;
}
export type Qualidade = "sem-dados" | "poucos-dados" | "suficiente";

export interface FaixaPreco { de: number; ate: number | null; quantos: number }

export interface Resumo {
  anuncios: number; mediana: number | null; de: number | null; ate: number | null;
  baixaram: number; percentagemBaixaram: number | null; saidasDoMercado: number; diasAteSair: number | null;
  faixas: FaixaPreco[];
}
export interface MetaMercado { qualidade: Qualidade; ultimaRecolha: string | null; todosOsAnos: boolean }
export interface Mercado { resumo: Resumo; meta: MetaMercado }

export interface PontoDia { data: string; mediana: number; anuncios: number }
export interface PontoAno { ano: number; mediana: number; anuncios: number }
export interface PontoKm { de: number; ate: number | null; mediana: number; anuncios: number }
export interface Evolucao { porDia: PontoDia[] | null; porAno: PontoAno[]; porKm: PontoKm[] }

export interface Veiculo {
  id: string; versao: string | null; ano: number | null; km: number | null; combustivel: string | null; caixa: string | null;
  preco: number; baixou: number; diasAnunciado: number; diasMinimo: boolean; fonte: string; url: string;
}
export interface Pagina<T> { itens: T[]; total: number; pagina: number; paginas: number }

export interface ModeloComparado { filtro: Filtro; resumo: Resumo; meta: MetaMercado; porAno: PontoAno[]; diferencaPorAno: number | null }

export interface ResultadoPesquisa { filtro: Filtro | null; anuncios: number }
