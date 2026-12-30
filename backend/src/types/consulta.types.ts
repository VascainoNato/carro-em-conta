import type { Avaliacao, CodigoPreco, EntradaAvaliacao } from './avaliacao.types.ts';
import type { Evolucao, FiltroMercado, MetaMercado, ModeloComparado, PaginaVeiculos, ResumoMercado } from './mercado.types.ts';
import type { EstadoProcesso } from './processo.types.ts';
import type { LinkPartilhado } from './partilha.types.ts';
import type { CodigoVeredicto, EntradaSimulacao, Simulacao } from './simulacao.types.ts';

type Entrada = Omit<EntradaAvaliacao, 'concelho'>;
export type ContasLojista = Pick<EntradaSimulacao, 'operacao' | 'objetivo' | 'objetivoEm' | 'reparacao' | 'preco' | 'iva'>;
/** Todos os campos da calculadora. "mediana" a null usa o preço do mercado; com valor, é o que a pessoa pôs no lugar dele. */
export type ContasCalculadora = Omit<EntradaSimulacao, 'mediana'> & { mediana: number | null };

/** O que a pessoa escreveu, para se poder repetir. */
export type PedidoConsulta =
  /** Comprar ou vender. "contas" só existe para o lojista. */
  | { tipo: 'avaliacao'; entrada: Entrada; contas: ContasLojista | null }
  /** "contas" a null: só se viu o preço do mercado. */
  | { tipo: 'calculadora'; entrada: Entrada; contas: ContasCalculadora | null }
  /** Um anúncio visto pelo link. Na loja, quem decide pode juntar as contas depois. */
  | { tipo: 'anuncio'; entrada: Entrada; link: string; contas: ContasLojista | null }
  | { tipo: 'comparacao'; modelos: FiltroMercado[] };

export const INTENCOES = ['negocio', 'valor'] as const;
export const PRAZOS = ['imediato', '1-mes', '3-meses', 'sem-data'] as const;
/** O que um particular pretende: comprar ou vender mesmo, e quando, ou só saber o valor. */
export type Interesse = { intencao: 'negocio'; prazo: (typeof PRAZOS)[number] } | { intencao: 'valor'; prazo: null };
/** O interesse vai à parte: mudá-lo não faz outra consulta. */
export type NovaConsulta = PedidoConsulta & { interesse?: Interesse | null; /** O pedido de cliente a que uma loja responde com esta consulta. */ solicitacao?: string | null };

/** O que o site respondeu nesse dia. */
export interface ResultadoCarro {
  /** null quando não havia carros suficientes. */
  mercado: number | null;
  /** Só com contas: o máximo a pagar ou o preço a anunciar. */
  valor: number | null;
  veredicto: { codigo: CodigoPreco | CodigoVeredicto; mensagem: string } | null;
}
/** Um por modelo, pela ordem do pedido. "mediana" é null sem anúncios. */
export interface ResultadoComparacao { resultados: { anuncios: number; mediana: number | null }[] }
export type ResultadoConsulta = ResultadoCarro | ResultadoComparacao;

/** O resultado inteiro, como a pessoa o viu. Fica guardado para se poder abrir mais tarde com os preços e os carros desse dia. */
export type VistoConsulta =
  | { avaliacao: Avaliacao; simulacao: Simulacao | null }
  /** A calculadora mostra também o mercado do modelo nesse ano, com a primeira página de carros. */
  | { avaliacao: Avaliacao; simulacao: Simulacao | null; mercado: { resumo: ResumoMercado; meta: MetaMercado; evolucao: Evolucao; veiculos: PaginaVeiculos } }
  | { modelos: ModeloComparado[] };

export type Consulta = { id: string; /** "TA-7K4M-92QX": o que se diz a quem dá apoio. */ numero: string; /** O que a pessoa lhe deu. */ nome: string | null; feitaEm: string; /** Só o particular o indica, a comprar ou a vender. */ interesse?: Interesse; /** É uma simulação para este pedido de cliente: a loja ainda não respondeu com ela. */ simula?: string; /** Quando se criou o primeiro link. */ partilhadaEm: string | null; /** Só nas listas, e só se a consulta já tiver um processo na loja. */ estado?: EstadoProcesso; /** O nome que a loja deu à coluna onde está, se não for o de origem. */ passo?: string } & (
  | Extract<PedidoConsulta, { tipo: 'avaliacao' }> & ResultadoCarro
  | Extract<PedidoConsulta, { tipo: 'calculadora' }> & ResultadoCarro
  | Extract<PedidoConsulta, { tipo: 'anuncio' }> & ResultadoCarro
  | Extract<PedidoConsulta, { tipo: 'comparacao' }> & ResultadoComparacao);
/** "visto" a null: guardada antes de se guardar o resultado inteiro. */
export type ConsultaVista = Consulta & { visto: VistoConsulta | null };
/** Só o que chega para a reconhecer e reativar: sem preços nem contas. */
export interface ConsultaCancelada { id: string; numero: string; nome: string | null; tipo: Consulta['tipo']; operacao: 'comprar' | 'vender' | null; carros: { marca: string; modelo: string | null; ano: number | null; anoMin?: number; anoMax?: number }[]; feitaEm: string; canceladaEm: string }

/** O que se pode ver da lista: o que a consulta respondeu, ou o que se fez com ela. */
export const VER = ['boas', 'medias', 'mas', 'sem-avaliacao', 'partilhadas', 'por-partilhar', 'semana'] as const;
export type Ver = (typeof VER)[number];
export type TipoLista = 'comprar' | 'vender' | 'comparar' | 'calculadora' | 'anuncio';
/** O que a consulta respondeu, um a um. "sem-avaliacao" é não ter resposta. */
export const RESULTADOS = ['bom-preco', 'preco-normal', 'caro', 'compensa', 'so-se-baixar', 'acima-do-limite', 'cabe-no-mercado', 'apertado', 'dificil', 'sem-avaliacao'] as const satisfies (CodigoPreco | CodigoVeredicto | 'sem-avaliacao')[];
/** Os filtros avançados. Somam-se uns aos outros, e os limites também contam. */
export interface FiltroAvancado {
  /** O nome que se lhe deu, ou o número. */ nome?: string; /** Marca e modelo. */ veiculo?: string; resultado?: (typeof RESULTADOS)[number];
  /** Dias em Portugal: "2026-12-27". */ dataMin?: string; dataMax?: string; anoMin?: number; anoMax?: number; kmMin?: number; kmMax?: number;
  /** O preço que a pessoa indicou. */ precoMin?: number; precoMax?: number; /** O preço que a lista mostra. */ valorMin?: number; valorMax?: number;
}
export interface FiltroLista extends FiltroAvancado { tipo?: TipoLista; ver?: Ver }
/** As contagens das ativas, para os números do painel e os filtros. */
export interface ResumoConsultas {
  total: number; canceladas: number;
  tipos: ({ tipo: TipoLista; total: number } & Record<Ver, number>)[];
  /** Os últimos carros consultados, sem repetir e do mais recente para o mais antigo. */
  carros: { marca: string; modelo: string; ano: number | null }[];
}

/** Quem abre a consulta, além de quem a fez. */
export interface AcessosConsulta {
  /** O nome da loja, se o responsável dela a puder abrir. Null se for só de quem a fez, ou se foi ele que a fez. */
  responsavel: string | null;
  conversas: { id: string; tipo: 'geral' | 'grupo' | 'direta' | 'cliente'; nome: string | null; /** Sem quem a fez. */ pessoas: string[]; comContas: boolean; enviadaEm: string }[];
  links: LinkPartilhado[];
}
