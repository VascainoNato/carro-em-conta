import type { FiltroMercado, Veiculo } from './mercado.types.ts';

export type Janela = 30 | 90;
/** Um modelo numa zona. "saidas" e "diasSair" são dos anúncios que saíram do mercado durante a janela, e não de vendas. */
export interface LinhaZona {
  marca: string; modelo: string; anuncios: number; /** Null com poucos anúncios. */ mediana: number | null;
  /** O preço mediano no início da janela. */ antes: number | null;
  saidas: number; /** Null com poucas saídas. */ diasSair: number | null; /** Há quantos dias estão à venda, pelo menos, metade dos anúncios. */ parado: number | null;
}
export const LISTAS_ZONA = ['mais', 'menos', 'depressa', 'pouca-oferta', 'parados', 'subidas', 'descidas'] as const;
export type ListaZona = (typeof LISTAS_ZONA)[number];
export interface GrupoZona { lista: ListaZona; /** O dia a partir do qual há recolhas suficientes. Null: já há. */ disponivelEm: string | null; linhas: LinhaZona[] }
/** Por onde se pode escolher. "sua" é o distrito do stand ou, num particular, o da morada, que não se repete nos outros grupos. */
export interface GrupoZonas { grupo: 'sua' | 'conjuntos' | 'ilhas' | 'distritos'; zonas: string[] }
/** O que se pode filtrar no Mercado. O preço é o último de cada anúncio. */
export interface FiltroZona extends Partial<Pick<FiltroMercado, 'marca' | 'modelo' | 'combustivel' | 'caixa' | 'anoMin' | 'anoMax' | 'kmMin' | 'kmMax'>> { precoMin?: number | null; precoMax?: number | null }
export interface MercadoZona { zona: string; zonas: GrupoZonas[]; dias: Janela; atualizado: string | null; listas: GrupoZona[] }
export interface Historico { inicio: string | null; fim: string | null }

export type CriteriosAviso = Pick<FiltroMercado, 'marca' | 'modelo' | 'combustivel' | 'caixa'> & { zona: string; anoMin: number | null; anoMax: number | null; kmMax: number | null; precoMax: number | null };
export interface AvisoMercado extends CriteriosAviso { id: string; criadoEm: string; /** Quantos anúncios apareceram nos últimos dias. */ novos: number }
/** O preço mediano e quantos anúncios havia num dia. "mediana" a null: eram poucos. */
export interface DiaSeguido { dia: string; mediana: number | null; anuncios: number }
export interface AvisoAberto extends AvisoMercado { anuncios: Veiculo[]; /** Do dia mais antigo para o mais recente. O limite de preço do aviso não conta: cortava os carros mais caros. */ evolucao: DiaSeguido[] }
/** Quantos anúncios de um modelo há numa zona. */
export interface OfertaZona { zona: string; anuncios: number; mediana: number | null }

interface Parte<T> { total: number; carros: T[] }
/** O que segue à segunda-feira. */
export interface ResumoSemanal {
  zona: string; parados: Parte<{ id: string; carro: string; dias: number }>;
  acima: Parte<{ id: string; carro: string; anunciado: number; mercado: number }>;
  depressa: { carro: string; dias: number; saidas: number }[];
}
