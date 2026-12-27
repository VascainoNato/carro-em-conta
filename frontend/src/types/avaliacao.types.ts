import type { CampoEscolha, CampoFormulario, Tom, VistaGrafico, VistaResposta } from "./ecra.types";
import type { FaixaPreco, PontoAno, PontoKm, Veiculo } from "./mercado.types";
import type { Operacao } from "./simulacao.types";

export interface ModeloCatalogo { modelo: string; anuncios: number; grupo: string | null; versao: string | null; /** Já contado na linha do modelo todo. */ parte?: boolean }
export interface MarcaCatalogo { marca: string; modelos: ModeloCatalogo[] }
export interface EntradaAvaliacao {
  operacao: Operacao; marca: string; modelo: string; ano: number; km: number;
  combustivel: string | null; caixa: string | null; preco: number | null; reparacao: number;
}
export type CodigoPreco = "bom-preco" | "preco-normal" | "caro" | "cabe-no-mercado" | "apertado" | "dificil";
export interface Avaliacao {
  parecidos: number;
  criterio: { anoMin: number; anoMax: number; kmMin: number; kmMax: number };
  precos: { baixo: number; mercado: number; alto: number; media: number } | null;
  analise: { total: number; diferenca: number; codigo: CodigoPreco; mensagem: string; maisBaratos: number } | null;
  venda: { depoisDeNegociar: number; stand: { de: number; ate: number } } | null;
  faixas: FaixaPreco[]; porAno: PontoAno[]; porKm: PontoKm[];
  veiculos: Veiculo[];
  avisos: string[];
}

/** Campos que se preenchem juntos. Os que têm "opcoes" são listas, os outros são números. */
export interface GrupoCampos { titulo: string; campos: (CampoEscolha | CampoFormulario)[]; /** Quando existe, o grupo pode ser retirado. */ retirar?: () => void }

export interface CarroParecido { id: string; preco: string; descricao: string; detalhe: string; fonte: string; url: string | null }
export interface VistaAvaliacao {
  carro: string;
  /** Frase que diz com que carros se comparou. */
  comparacao: string;
  rotulo: string; valor: string;
  veredicto: { tom: Tom; mensagem: string; explicacao: string } | null;
  precos: { id: string; rotulo: string; valor: string; detalhe: string; destaque: boolean }[];
  venda: { rotulo: string; valor: string; detalhe: string }[];
  /** Só para o lojista: o lucro e as contas linha a linha. */
  ganho: { rotulo: string; valor: string } | null;
  /** Diz em que preço de venda assenta a conta de quem ainda não comprou. */
  nota: string | null;
  contas: VistaResposta["contas"];
  lucro: string | null;
  graficos: { precos: VistaGrafico | null; anos: VistaGrafico | null; km: VistaGrafico | null };
  carros: CarroParecido[];
  avisos: string[];
}
