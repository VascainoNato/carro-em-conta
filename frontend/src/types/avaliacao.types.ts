import type { CampoEscolha, CampoFormulario, CampoIntervalo, CampoOpcoes, Tom, VistaGrafico, VistaResposta } from "./ecra.types";
import type { FaixaPreco, GrupoPreco, Limites, PesosPreco, PontoAno, PontoKm, Veiculo } from "./mercado.types";
import type { VistaResumo } from "./relatorio.types";
import type { Operacao } from "./simulacao.types";

export interface ModeloCatalogo { modelo: string; anuncios: number; grupo: string | null; versao: string | null; /** Já contado na linha do modelo todo. */ parte?: boolean }
export interface MarcaCatalogo { marca: string; modelos: ModeloCatalogo[] }
export interface EntradaAvaliacao extends Limites {
  operacao: Operacao; marca: string; /** A null, todos os modelos da marca. */ modelo: string | null; /** A null quando se indica um intervalo. */ ano: number | null; km: number | null;
  /** O que se pretende receber (vender) ou o orçamento (comprar), no lugar do preço. */ precoMin?: number | null; precoMax?: number | null;
  combustivel: string | null; caixa: string | null; preco: number | null; reparacao: number;
}
export type CodigoPreco = "bom-preco" | "preco-normal" | "caro" | "cabe-no-mercado" | "apertado" | "dificil";
export interface ModeloProximo { marca: string; modelo: string; ano: number; mediana: number; km: number | null; anuncios: number }
/** O que os anúncios dizem além do preço. Nunca leva o preço que a pessoa escreveu. */
export interface DetalheAvaliacao {
  minimo: number; maximo: number;
  /** Quantos carros custam menos do que cada preço. */ abaixo: { baixo: number; mercado: number; alto: number };
  vizinhos: { criterio: Avaliacao["criterio"]; carros: number };
  /** Cada ponto junta carros com km próximos. */ linha?: { km: number; mediana: number; anuncios: number }[];
  /** No lugar da linha, nas primeiras consultas com detalhe: um ponto por anúncio. */ pontos?: { km: number; preco: number }[];
  pesos: PesosPreco | null;
  combustiveis: GrupoPreco[]; caixas: GrupoPreco[]; distritos: GrupoPreco[];
  proximos: ModeloProximo[];
  concorrentes: { quantos: number; carros: Veiculo[] } | null;
  base: { carros: number; sites: number; recolha: string | null; nivel: "alta" | "media" | "baixa"; explicacao: string };
}
/** O que vimos de um anúncio, recolha a recolha. */
export interface HistoriaAnuncio {
  fonte: string; /** Falso quando saiu do mercado, o que não quer dizer vendido. */ aVenda: boolean; vistoEm: string;
  dias: number; /** Já existia na primeira recolha: o número de dias é um mínimo. */ diasMinimo: boolean;
  precoInicial: number; preco: number; precos: { data: string; preco: number }[];
}
export interface Avaliacao {
  parecidos: number;
  criterio: { anoMin: number | null; anoMax: number | null; kmMin: number | null; kmMax: number | null };
  precos: { baixo: number; mercado: number; alto: number; media: number } | null;
  analise: { total: number; diferenca: number; codigo: CodigoPreco; mensagem: string; maisBaratos: number } | null;
  /** Estes dois não vêm nas consultas guardadas antes de existirem. */
  intervalo?: { codigo: CodigoPreco; mensagem: string; diferenca: number; dentro: number } | null;
  porModelo?: { modelo: string; mediana: number; anuncios: number }[];
  venda: { depoisDeNegociar: number; stand: { de: number; ate: number } } | null;
  faixas: FaixaPreco[]; porAno: PontoAno[]; porKm: PontoKm[];
  veiculos: Veiculo[];
  /** Não vem nas consultas guardadas antes de existir, nem sem preço de mercado. */
  detalhe?: DetalheAvaliacao | null;
  avisos: string[];
  /** Só ao avaliar um anúncio pelo link: o que sabemos dele, ou null se não o temos. */ anuncio?: HistoriaAnuncio | null;
}

/** Campos que se preenchem juntos. Os que têm "opcoes" são listas, os outros são números. */
export interface GrupoCampos { titulo: string; campos: (CampoEscolha | CampoFormulario | CampoIntervalo | CampoOpcoes)[]; /** Quando existe, o grupo pode ser retirado. */ retirar?: () => void }

export interface CarroParecido { id: string; preco: string; descricao: string; detalhe: string; fonte: string; url: string | null }
export interface VistaAvaliacao {
  carro: string;
  /** Frase que diz com que carros se comparou. */
  comparacao: string;
  rotulo: string; valor: string;
  veredicto: { tom: Tom; mensagem: string; explicacao: string } | null;
  /** Só para o lojista: o preço de mercado visto pelo intervalo que ele pretende. */
  pretendido: string | null;
  precos: { id: string; rotulo: string; valor: string; detalhe: string; tom: Tom; /** O preço da pessoa, na linha onde fica. */ aqui: string | null }[];
  venda: { rotulo: string; valor: string; detalhe: string }[];
  /** Só para o lojista: o lucro e as contas linha a linha. */
  ganho: { rotulo: string; valor: string } | null;
  /** Diz em que preço de venda assenta a conta de quem ainda não comprou. */
  nota: string | null;
  contas: VistaResposta["contas"];
  lucro: string | null;
  graficos: { modelos: VistaGrafico | null; precos: VistaGrafico | null; anos: VistaGrafico | null; km: VistaGrafico | null };
  resumo: VistaResumo;
  /** Só ao avaliar um anúncio. "linhas" vazia: não o temos, e só há o link. */
  anuncio: { linhas: { rotulo: string; valor: string }[]; url: string | null } | null;
  tituloCarros: string;
  carros: CarroParecido[];
  avisos: string[];
}
