import type { Cenario } from "./simulacao.types";

/** O lojista pode consultar o preço de venda antes de comprar o carro, ou depois. */
export type Situacao = "por-comprar" | "comprado";
export type Percurso = Cenario | "lojista-vender-comprado";
/** O profissional também compra carros para si. As contas são as do particular, mas os textos dizem-no. */
export type PercursoTextos = Percurso | "lojista-comprar-proprio";

/** Os passos preenchidos na mesma página. O objetivo e o perfil escolhem-se antes, cada um na sua. */
export type PassoCarro = "carro" | "valores" | "resultado";
export type Passo = "objetivo" | "perfil" | PassoCarro;

export type PassoComparar = "modelos" | "resultado";
/** Avaliar um anúncio: colar o link, confirmar o carro e ver o resultado. */
export type PassoAnuncio = "link" | "carro" | "resultado";
export type PassoCalculadora = "carro" | "contas";

/** O carro escolhido na página inicial ou no painel. O modelo e o ano podem ficar por escolher. */
export interface CarroEscolhido { marca?: string; modelo?: string; ano?: string }

export interface Etapa { id: string; nome: string; estado: "feita" | "atual" | "por-fazer"; href?: string }
