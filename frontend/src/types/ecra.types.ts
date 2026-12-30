import type { Mascara } from "@/lib/mascara";
import type { VistaFacto } from "./relatorio.types";

/** Formas que os componentes recebem: textos prontos e posições já calculadas, em percentagem. */
export interface Indicador { id: string; rotulo: string; valor: string; detalhe?: string }
/** Os ângulos vão de -90, à esquerda, a 90. "acesas" são as zonas já percorridas, de 0 a 3. */
export interface VistaMostrador { graus: number; acesas: number; marcas?: { graus: number; texto: string }[] }
/** "href" abre as consultas que o número conta. Sem nenhuma, não há o que abrir. */
export type NumeroPainel = Indicador & { href: string | null };
export interface VistaNumeros { gerais: NumeroPainel[]; /** Juntas, dão todas as consultas. */ respostas: (NumeroPainel & { tom: Tom | null })[] }

/** Barras prontas e uma frase que explica o que está destacado. */
export interface VistaGrafico { titulo: string; legenda: string; barras: Barra[] }

/** O mercado de um modelo, no painel. */
export interface VistaModelo { nome: string; dados: Indicador[]; anos: VistaGrafico | null; km: VistaGrafico | null; aviso: string | null }

export interface PontoLinha { id: string; rotulo: string; valor: string; detalhe: string; x: number; y: number }
export interface VistaLinha {
  pontos: PontoLinha[]; caminho: string; eixo: { rotulo: string; y: number }[]; inicio: string; fim: string; ultimo: PontoLinha;
}
/** Os períodos que se podem escolher, em dias. */
export type Dias = "7" | "30" | "90" | "365";
export interface Barra { id: string; rotulo: string; valor: string; detalhe: string; largura: number; destaque: boolean; /** A parte do total: "30%". */ parte?: string; /** Só onde a cor quer dizer alguma coisa. */ tom?: Tom | null }

export interface LinhaVeiculo {
  id: string; versao: string; ano: string; km: string; combustivel: string; caixa: string;
  preco: string; baixou: string | null; dias: string; fonte: string; url: string | null;
}
export interface VistaTabela { linhas: LinhaVeiculo[]; resumo: string }

export type Tom = "bom" | "atencao" | "mau";
export interface VistaResposta {
  rotulo: string; valor: string;
  veredicto: { tom: Tom; mensagem: string } | null;
  ganho: { rotulo: string; valor: string } | null;
  stand: string | null;
  /** O lucro pretendido sobre o custo e sobre a venda, numa frase. */
  lucro: string | null;
  contas: { rotulo: string; valor: string; resultado: boolean }[];
  avisos: string[];
}
export interface Opcao<T extends string = string> { valor: T; rotulo: string; /** As opções seguidas com o mesmo grupo aparecem juntas, com este nome por cima. */ grupo?: string }
export interface CampoFormulario { id: string; rotulo: string; valor: string; mascara: Mascara; /** Quando se pode escrever em mais do que uma unidade. "id" é o campo que guarda a escolhida. */ unidades?: { id: string; legenda: string; valor: string; opcoes: (Opcao & { nome: string })[] }; ajuda?: string; erro?: string; autoComplete?: string }
/** Um valor exato ou um intervalo. "id" é o campo que guarda a caixa marcada. */
export interface CampoIntervalo { id: string; tipo: "ano" | "km" | "preco"; rotulo: string; /** O texto da caixa. Null quando a escolha se faz noutro campo. */ caixa: string | null; marcado: boolean; /** Null quando só se pode indicar um intervalo. */ exato: CampoFormulario | null; /** De e até. */ limites: CampoFormulario[]; ajuda?: string }
/** Botões lado a lado, para escolher um de poucos caminhos. */
export interface CampoOpcoes { id: string; legenda: string; valor: string; botoes: Opcao[]; ajuda?: string }
export interface CampoTexto { id: string; rotulo: string; valor: string; tipo?: "email" | "date"; /** Várias linhas, para um texto mais comprido. */ area?: boolean; /** A altura inicial da área: 4, se não se disser. */ linhas?: number; /** Letras que a área aceita: 1000, se não se disser. */ maximo?: number; ajuda?: string; erro?: string; autoComplete?: string; /** As opções que batem certo com o que já se escreveu, pela ordem em que aparecem. */ sugestoes?: string[] }
export interface CampoEscolha { id: string; rotulo: string; valor: string; opcoes: Opcao[]; desativado?: boolean; erro?: string }

export interface ColunaComparacao { id: string; nome: string; detalhe: string; preco: string; anuncios: string; /** Do mais barato para o mais caro. Null sem dois preços diferentes. */ lugar: { tom: Tom; mensagem: string } | null; /** Em que é que este ganha aos outros. */ selos: string[] }
export interface VistaComparacao {
  /** A diferença de preço numa frase. Só com pelo menos dois preços. */
  frase: string | null;
  colunas: ColunaComparacao[];
  linhas: { rotulo: string; valores: { texto: string; selo?: string }[] }[];
  graficos: { id: string; titulo: string; barras: Barra[] }[];
  factos: VistaFacto[];
  avisos: string[];
}
