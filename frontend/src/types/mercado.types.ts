/** Um lado em falta está em aberto. */
export interface Limites { anoMin?: number | null; anoMax?: number | null; kmMin?: number | null; kmMax?: number | null }
export interface Filtro extends Limites {
  marca: string; /** A null, todos os modelos da marca. */ modelo: string | null;
  ano?: number | null; /** Conta os carros com quilómetros próximos destes. */ km?: number | null;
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
  id: string; /** Não vem nas consultas guardadas antes de existir. */ modelo?: string; versao: string | null; ano: number | null; km: number | null; combustivel: string | null; caixa: string | null;
  preco: number; baixou: number; diasAnunciado: number; diasMinimo: boolean; fonte: string; url: string;
}
export interface Pagina<T> { itens: T[]; total: number; pagina: number; paginas: number }

export interface ModeloComparado { filtro: Filtro; resumo: Resumo; meta: MetaMercado; porAno: PontoAno[]; diferencaPorAno: number | null; /** Estes dois não vêm nas consultas guardadas antes de existirem. */ perfil?: PerfilModelo | null; mesmoValor?: { valor: number; ano: number | null; mediana: number | null } | null }
export interface GrupoPreco { nome: string; mediana: number; anuncios: number }
/** Quanto o preço desce, em euros. "porAno" a null: são todos do mesmo ano. */
export interface PesosPreco { porAno: number | null; por10Mil: number; carros: number }
export interface MaisComum { nome: string; parte: number }
export interface PerfilModelo { km: number | null; combustivel: MaisComum | null; caixa: MaisComum | null; distrito: MaisComum | null; pesos: PesosPreco | null }

export interface ResultadoPesquisa { filtro: Filtro | null; anuncios: number }
