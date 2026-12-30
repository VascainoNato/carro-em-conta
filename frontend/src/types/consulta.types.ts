import type { EstadoProcesso } from "./processo.types";
import type { Avaliacao, CodigoPreco, EntradaAvaliacao } from "./avaliacao.types";
import type { Tom } from "./ecra.types";
import type { Evolucao, Filtro, Mercado, ModeloComparado, Pagina, Veiculo } from "./mercado.types";
import type { LinkCriado } from "./partilha.types";
import type { CodigoVeredicto, EntradaSimulacao, Operacao, Simulacao } from "./simulacao.types";

export type ContasConsulta = Pick<EntradaSimulacao, "operacao" | "objetivo" | "objetivoEm" | "reparacao" | "preco" | "iva">;
/** Todos os campos da calculadora. "mediana" a null usa o preço do mercado. */
export type ContasCalculadora = Omit<EntradaSimulacao, "mediana"> & { mediana: number | null };
/** O que a pessoa escreveu em Comprar ou em Vender. "contas" só existe para o lojista. */
export interface PedidoAvaliacao { entrada: EntradaAvaliacao; contas: ContasConsulta | null }

/** O que um particular pretende: comprar ou vender mesmo, e quando, ou só saber o valor. */
export type Prazo = "imediato" | "1-mes" | "3-meses" | "sem-data";
export type Interesse = { intencao: "negocio"; prazo: Prazo } | { intencao: "valor"; prazo: null };
/** O interesse vai à parte: mudá-lo não faz outra consulta. */
export type NovaConsulta = PedidoConsulta & { interesse?: Interesse | null; /** O pedido de cliente a que a loja responde. */ solicitacao?: string | null };
export type PedidoConsulta =
  | ({ tipo: "avaliacao" } & PedidoAvaliacao)
  /** "contas" a null: só se viu o preço do mercado. */
  | { tipo: "calculadora"; entrada: EntradaAvaliacao; contas: ContasCalculadora | null }
  /** Um anúncio visto pelo link. Na loja, quem decide pode juntar as contas depois. */
  | { tipo: "anuncio"; entrada: EntradaAvaliacao; link: string; contas: ContasConsulta | null }
  | { tipo: "comparacao"; modelos: Filtro[] };

interface ResultadoCarro {
  mercado: number | null; valor: number | null;
  veredicto: { codigo: CodigoPreco | CodigoVeredicto; mensagem: string } | null;
}
type Guardada = { id: string; /** "TA-7K4M-92QX". */ numero: string; /** O que a pessoa lhe deu. */ nome: string | null; feitaEm: string; /** Só o particular o indica, a comprar ou a vender. */ interesse?: Interesse; /** Quando se criou o primeiro link. */ partilhadaEm: string | null; /** É uma simulação da loja para este pedido de cliente. */ simula?: string; /** Só nas listas, e só se já tiver um processo na loja. */ estado?: EstadoProcesso; /** O nome que a loja deu à coluna onde está, se não for o de origem. */ passo?: string };
export type ConsultaAvaliacao = Guardada & Extract<PedidoConsulta, { tipo: "avaliacao" }> & ResultadoCarro;
export type ConsultaCalculadora = Guardada & Extract<PedidoConsulta, { tipo: "calculadora" }> & ResultadoCarro;
export type ConsultaAnuncio = Guardada & Extract<PedidoConsulta, { tipo: "anuncio" }> & ResultadoCarro;
/** Um resultado por modelo, pela mesma ordem. */
export type ConsultaComparacao = Guardada & Extract<PedidoConsulta, { tipo: "comparacao" }> & { resultados: { anuncios: number; mediana: number | null }[] };
export type Consulta = ConsultaAvaliacao | ConsultaCalculadora | ConsultaAnuncio | ConsultaComparacao;

/** Só o que chega para a reconhecer: enquanto está cancelada, não se vê o resultado. */
export interface ConsultaCancelada { id: string; numero: string; nome: string | null; tipo: Consulta["tipo"]; operacao: Operacao | null; carros: Pick<Filtro, "marca" | "modelo" | "ano" | "anoMin" | "anoMax">[]; feitaEm: string; canceladaEm: string }
/** Quem abre a consulta, além de quem a fez. */
export interface AcessosConsulta {
  /** A loja cujo responsável a vê. */ responsavel: string | null;
  conversas: { id: string; tipo: "geral" | "grupo" | "direta" | "cliente"; nome: string | null; pessoas: string[]; comContas: boolean; enviadaEm: string }[];
  links: LinkCriado[];
}
export type SeparadorConsultas = "ativas" | "canceladas";
export type JanelaConsulta = "nome" | "acessos" | "cancelar";

interface VistoCarro { avaliacao: Avaliacao; simulacao: Simulacao | null }
/** O resultado inteiro, como estava no dia da consulta. */
export interface Vistos {
  avaliacao: VistoCarro;
  calculadora: VistoCarro & { mercado: Mercado & { evolucao: Evolucao; veiculos: Pagina<Veiculo> } };
  anuncio: VistoCarro;
  comparacao: { modelos: ModeloComparado[] };
}

/** Como a pessoa vê cada consulta: pela página onde a fez. */
export type TipoConsulta = Operacao | "comparar" | "calculadora" | "anuncio";
/** As contagens das ativas, para os números do painel e os filtros. */
export interface ResumoConsultas {
  total: number; canceladas: number;
  tipos: ({ tipo: TipoConsulta; total: number } & Record<EstadoConsulta, number>)[];
  /** Os últimos carros consultados, do mais recente para o mais antigo. */ carros: { marca: string; modelo: string; ano?: number | null }[];
}
/** Os filtros avançados, como a API os recebe e como vão no endereço. */
export interface FiltrosAvancados {
  nome?: string; veiculo?: string; resultado?: string; /** "2026-12-27". */ dataMin?: string; dataMax?: string;
  anoMin?: number; anoMax?: number; kmMin?: number; kmMax?: number; precoMin?: number; precoMax?: number; valorMin?: number; valorMax?: number;
}
/** O que a consulta respondeu, ou o que se fez com ela. Vai no endereço, em "ver". */
export type EstadoConsulta = "boas" | "medias" | "mas" | "sem-avaliacao" | "partilhadas" | "por-partilhar" | "semana";
export interface VistaConsulta {
  id: string; tipo: TipoConsulta; /** "Compra", "Venda"… */ nome: string; numero: string;
  /** O nome que a pessoa lhe deu ou, sem ele, o carro. */ titulo: string;
  carro: string; detalhe: string; quando: string;
  rotulo: string; valor: string;
  veredicto: { tom: Tom; mensagem: string } | null;
  /** Em que ponto vai na loja. Null se ainda não começou. */ estado: { nome: string; tom: Tom | null } | null;
  partilhada: boolean;
  /** O resultado desta consulta. */
  href: string;
}
