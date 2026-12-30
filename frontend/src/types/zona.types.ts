import type { Veiculo } from "./mercado.types";

export type Janela = "30" | "90";
/** "distrito" é o do stand ou, num particular, o da morada. Os outros são os nomes que a API dá em "zonas". */
export type Zona = string;
export interface GrupoZonas { grupo: "sua" | "conjuntos" | "ilhas" | "distritos"; zonas: string[] }
/** Ver backend/MERCADO.md. O preço é o último de cada anúncio. */
export interface FiltroZona { marca?: string; modelo?: string; combustivel?: string; caixa?: string; anoMin?: number; anoMax?: number; kmMin?: number; kmMax?: number; precoMin?: number; precoMax?: number }
/** Ver backend/MERCADO.md. "saidas" são anúncios que saíram do mercado, e não vendas. */
export interface LinhaZona { marca: string; modelo: string; anuncios: number; mediana: number | null; antes: number | null; saidas: number; diasSair: number | null; parado: number | null }
export type ListaZona = "mais" | "menos" | "depressa" | "pouca-oferta" | "parados" | "subidas" | "descidas";
export interface MercadoZona { zona: string; /** Por onde se pode escolher, por grupos. */ zonas: GrupoZonas[]; dias: number; atualizado: string | null; listas: { lista: ListaZona; disponivelEm: string | null; linhas: LinhaZona[] }[] }
export interface PedidoAviso { zona: Zona; marca: string; modelo: string | null; anoMin: number | null; anoMax: number | null; kmMax: number | null; precoMax: number | null; combustivel: string | null; caixa: string | null }
export interface AvisoMercado extends Omit<PedidoAviso, "zona"> { id: string; zona: string; criadoEm: string; novos: number }
/** "mediana" a null: nesse dia havia poucos anúncios. */
export interface DiaSeguido { dia: string; mediana: number | null; anuncios: number }
export interface AvisoAberto extends AvisoMercado { anuncios: Veiculo[]; evolucao: DiaSeguido[] }
/** Quantos anúncios de um modelo há numa zona. */
export interface OfertaZona { zona: string; anuncios: number; mediana: number | null }
/** O que se vê na evolução de um aviso. */
export type GraficoAviso = "preco" | "anuncios";

export interface VistaLinhaZona { id: string; nome: string; carro: { marca: string; modelo: string }; destaque: string; /** De 0 a 100, em relação à maior da lista. */ largura: number; dados: { rotulo: string; valor: string }[] }
/** O que se procura, uma condição por etiqueta. */
export interface EtiquetaAviso { tipo: "zona" | "ano" | "km" | "preco" | "combustivel" | "caixa"; texto: string }
export interface VistaAvisoMercado { id: string; nome: string; /** Vai na matrícula do carro. */ marca: string; zona: string; etiquetas: EtiquetaAviso[]; novos: string; tem: boolean }
