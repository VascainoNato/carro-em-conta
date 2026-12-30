import type { Barra, Tom } from "./ecra.types";

/** Cada relatório tem a sua cor e a sua cena no topo. */
export type Tema = "comprar" | "vender" | "comparar" | "calculadora" | "anuncio";

/** Cada quarto da régua tem um quarto dos carros: as marcas ficam sempre à mesma distância. As posições são percentagens. */
export interface VistaRegua {
  marcas: { id: string; rotulo: string; valor: string; x: number; /** As pontas não têm luz. */ tom?: Tom }[];
  carro: { rotulo: string; valor: string; x: number } | null;
  legenda: string;
}
export interface VistaBase { nivel: string; texto: string; explicacao: string }
/** O que também se vê no site: poucos factos, a régua e com que carros se comparou. */
/** O que a comparação concluiu, com a luz do semáforo. */
export interface VistaConclusao { tom: Tom; titulo: string; texto: string }
export interface VistaFacto { texto: string; /** Só quando o facto é bom ou mau para a pessoa. */ tom?: Tom }
export interface VistaResumo { conclusao: VistaConclusao | null; factos: VistaFacto[]; regua: VistaRegua | null; base: VistaBase | null }

export interface MarcaEixo { rotulo: string; pos: number }
/** O preço ao longo dos km, desenhado como uma estrada. */
export interface VistaEstrada {
  titulo: string; legenda: string;
  pontos: { x: number; y: number; valor: string }[];
  /** "y" a null: a pessoa não indicou um preço, e só se marcam os quilómetros. */
  carro: { x: number; y: number | null; rotulo: string } | null;
  eixoX: MarcaEixo[]; eixoY: MarcaEixo[];
}
export interface VistaIdades { titulo: string; legenda: string; linhas: { id: string; nome: string; pontos: { x: number; y: number }[] }[]; eixoX: MarcaEixo[]; eixoY: MarcaEixo[] }
/** Uma conta linha a linha, em que cada barra começa onde a anterior acabou. */
export interface VistaCascata { titulo: string; passos: { rotulo: string; valor: string; inicio: number; largura: number; total: boolean }[]; nota: string | null }
export interface VistaQuadro { titulo: string; legenda: string; cabecas: string[]; linhas: { celulas: string[]; tom?: Tom }[] }
export interface VistaBloco { titulo: string; legenda: string; barras: Barra[] }
export interface VistaPesos { titulo: string; legenda: string; valores: { rotulo: string; valor: string }[] }

/** O resto do relatório em PDF. Um bloco sem carros suficientes vem a null. */
export interface DetalheCarro {
  cascata: VistaCascata | null; cenarios: VistaQuadro | null; estrada: VistaEstrada | null; pesos: VistaPesos | null;
  grupos: VistaBloco[]; quadros: VistaQuadro[];
  /** O preço de mercado de um carro da garagem, semana a semana. */ evolucao?: VistaIdades | null;
}
export interface DetalheComparacao { idades: VistaIdades | null; linhas: { rotulo: string; valores: string[] }[]; mesmoValor: VistaQuadro | null; base: string | null }
